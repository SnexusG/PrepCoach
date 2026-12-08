import type { Difficulty, PrepConfig, Track } from './config';
import { attemptActiveSeconds, logActivity } from './activity';
import { getPreference, type DB } from './db';
import {
  computeOutcome,
  expectedScore,
  normalizeHints,
  overallRating,
  performanceRating,
  updateWeight,
  type Observation,
  type OutcomeResult,
  type Rubric,
} from './rating';
import { scheduleReview, struggleReasons, type ReviewState } from './spacedRepetition';
import { applyWeaknessObservations, type WeaknessChange, type WeaknessObservation } from './weaknesses';

export interface ProblemRow {
  slug: string;
  track: Track;
  title: string;
  topicId: number;
  topic: string;
  secondaryTopics: string[];
  difficulty: Difficulty;
  difficultyRating: number;
  url: string | null;
  generated: boolean;
}

export interface AttemptRow {
  id: number;
  sessionId: number | null;
  problemSlug: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  isReview: boolean;
  startedAt: string;
  finishedAt: string | null;
  solveTimeSec: number | null;
  /** Time actually spent working (see activity.ts); null for attempts recorded before tracking existed. */
  activeTimeSec: number | null;
  hintsUsed: number;
  testsPassed: number | null;
  testsTotal: number | null;
  lastRunAt: string | null;
  outcomeScore: number | null;
  tutorSummary: string | null;
}

export function getProblem(db: DB, slug: string): ProblemRow {
  const row = db
    .prepare(
      `SELECT p.slug, p.track, p.title, p.topic_id AS topicId, t.name AS topic, p.secondary_topics AS secondaryTopics,
              p.difficulty, p.difficulty_rating AS difficultyRating, p.url, p.generated
       FROM problems p JOIN topics t ON t.id = p.topic_id WHERE p.slug = ?`,
    )
    .get(slug) as (Omit<ProblemRow, 'secondaryTopics' | 'generated'> & { secondaryTopics: string; generated: number }) | undefined;
  if (!row) throw new Error(`Unknown problem: "${slug}"`);
  return { ...row, secondaryTopics: JSON.parse(row.secondaryTopics), generated: !!row.generated };
}

const ATTEMPT_COLS = `id, session_id AS sessionId, problem_slug AS problemSlug, status, is_review AS isReview,
  started_at AS startedAt, finished_at AS finishedAt, solve_time_sec AS solveTimeSec, active_time_sec AS activeTimeSec,
  hints_used AS hintsUsed, tests_passed AS testsPassed, tests_total AS testsTotal, last_run_at AS lastRunAt,
  outcome_score AS outcomeScore, tutor_summary AS tutorSummary`;

function mapAttempt(r: any): AttemptRow {
  return { ...r, isReview: !!r.isReview };
}

export function getOpenAttempt(db: DB, slug: string): AttemptRow | undefined {
  const r = db
    .prepare(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE problem_slug = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1`)
    .get(slug);
  return r ? mapAttempt(r) : undefined;
}

export function getAttempt(db: DB, id: number): AttemptRow {
  const r = db.prepare(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE id = ?`).get(id);
  if (!r) throw new Error(`Attempt #${id} not found`);
  return mapAttempt(r);
}

function requireOpenAttempt(db: DB, slug: string): AttemptRow {
  const a = getOpenAttempt(db, slug);
  if (!a) throw new Error(`No attempt in progress for "${slug}". Run \`prep start ${slug}\` first.`);
  return a;
}

function activeSessionId(db: DB): number | null {
  const v = getPreference(db, 'active_session_id');
  return v ? Number(v) : null;
}

/** Opens an attempt (timer starts). Returns the existing open attempt if there is one. */
export function startAttempt(
  db: DB,
  slug: string,
  opts: { isReview?: boolean; now?: Date } = {},
): { attempt: AttemptRow; resumed: boolean } {
  getProblem(db, slug);
  const open = getOpenAttempt(db, slug);
  if (open) return { attempt: open, resumed: true };
  const now = opts.now ?? new Date();
  const isReview = opts.isReview ?? false;
  const sessionId = activeSessionId(db);
  const id = db.transaction(() => {
    const id = Number(
      db
        .prepare('INSERT INTO attempts (session_id, problem_slug, is_review, started_at) VALUES (?, ?, ?, ?)')
        .run(sessionId, slug, isReview ? 1 : 0, now.toISOString()).lastInsertRowid,
    );
    if (isReview && sessionId) db.prepare('UPDATE sessions SET reviews_served = reviews_served + 1 WHERE id = ?').run(sessionId);
    logActivity(db, id, 'start', now);
    return id;
  })();
  return { attempt: getAttempt(db, id), resumed: false };
}

/** Logs a hint. Levels only go up; returns the new level. */
export function recordHint(db: DB, cfg: PrepConfig, slug: string, level: number, now = new Date()): number {
  const a = requireOpenAttempt(db, slug);
  const lvl = normalizeHints(level, cfg);
  if (lvl <= a.hintsUsed) return a.hintsUsed;
  db.transaction(() => {
    db.prepare('INSERT INTO hint_log (attempt_id, level, given_at) VALUES (?, ?, ?)').run(a.id, lvl, now.toISOString());
    db.prepare('UPDATE attempts SET hints_used = ? WHERE id = ?').run(lvl, a.id);
    logActivity(db, a.id, 'hint', now);
  })();
  return lvl;
}

/** Stores the latest test run on the open attempt (if any). */
export function recordTestRun(db: DB, slug: string, passed: number, total: number, now = new Date()): void {
  const a = getOpenAttempt(db, slug);
  if (!a) return;
  db.prepare('UPDATE attempts SET tests_passed = ?, tests_total = ?, last_run_at = ? WHERE id = ?').run(
    passed,
    total,
    now.toISOString(),
    a.id,
  );
  logActivity(db, a.id, 'run', now);
}

function elapsedSec(startedAt: string, now: Date): number {
  return Math.max(0, Math.round((now.getTime() - new Date(startedAt).getTime()) / 1000));
}

/** Logs the finishing event and returns the attempt's active time up to `now`. */
function finishActiveTime(db: DB, cfg: PrepConfig, a: AttemptRow, now: Date): number {
  logActivity(db, a.id, 'finish', now);
  return attemptActiveSeconds(db, cfg, a.id, a.startedAt, now.toISOString());
}

export interface AbandonResult extends AttemptRow {
  /** Rating changes from scoring the give-up as rating.abandonOutcome (a loss against the problem by default). */
  changes: RatingChange[];
  overallBefore: number;
  overallAfter: number;
}

/**
 * Abandon: the problem stays unsolved (re-served in a later session) and no review is scheduled, but it counts as
 * a loss against the problem — Elo is updated with outcome = rating.abandonOutcome, like a submission scoring that.
 */
export function abandonAttempt(db: DB, cfg: PrepConfig, slug: string, opts: { summary?: string; now?: Date } = {}): AbandonResult {
  const a = requireOpenAttempt(db, slug);
  const problem = getProblem(db, slug);
  const now = opts.now ?? new Date();
  return db.transaction((): AbandonResult => {
    const elo = applyRatingUpdate(db, cfg, problem, a, cfg.rating.abandonOutcome, now.toISOString());
    const active = finishActiveTime(db, cfg, a, now);
    db.prepare(
      `UPDATE attempts SET status = 'abandoned', finished_at = ?, solve_time_sec = ?, active_time_sec = ?, tutor_summary = ?
       WHERE id = ?`,
    ).run(now.toISOString(), elapsedSec(a.startedAt, now), active, opts.summary ?? null, a.id);
    return { ...getAttempt(db, a.id), ...elo };
  })();
}

/** Untouched = opened but no code edit, test run, hint or tutor message yet: only such an attempt can be discarded. */
export function isUntouched(db: DB, a: AttemptRow): boolean {
  if (a.status !== 'in_progress' || a.hintsUsed > 0 || a.lastRunAt) return false;
  return !db
    .prepare(`SELECT 1 FROM attempt_activity WHERE attempt_id = ? AND kind IN ('edit', 'run', 'hint', 'tutor') LIMIT 1`)
    .get(a.id);
}

/**
 * Discard: deletes an untouched open attempt as if it was never started (an accidental start). Ratings, history and
 * review due dates are unchanged. Anything with work in it must be submitted or abandoned instead.
 */
export function discardAttempt(db: DB, slug: string): AttemptRow {
  const a = requireOpenAttempt(db, slug);
  if (!isUntouched(db, a)) {
    throw new Error(`Attempt #${a.id} on ${slug} already has work in it (edits, test runs, hints or tutor messages): submit or abandon it.`);
  }
  db.transaction(() => {
    db.prepare('DELETE FROM attempt_activity WHERE attempt_id = ?').run(a.id);
    if (a.isReview && a.sessionId) {
      db.prepare('UPDATE sessions SET reviews_served = MAX(0, reviews_served - 1) WHERE id = ?').run(a.sessionId);
    }
    db.prepare('DELETE FROM attempts WHERE id = ?').run(a.id);
  })();
  return a;
}

export interface TopicRating {
  topicId: number;
  topic: string;
  rating: number;
  attempts: number;
  lastUpdated: string | null;
}

export function topicRatings(db: DB, track: Track): TopicRating[] {
  return db
    .prepare(
      `SELECT t.id AS topicId, t.name AS topic, r.rating, r.attempts_count AS attempts, r.last_updated AS lastUpdated
       FROM topics t JOIN ratings r ON r.topic_id = t.id WHERE t.track = ? ORDER BY t.sort_order`,
    )
    .all(track) as TopicRating[];
}

export function computeOverallRating(db: DB, cfg: PrepConfig, track: Track): number {
  const freq = Object.fromEntries(cfg.topics[track].map((t) => [t.name, t.frequencyWeight]));
  return overallRating(topicRatings(db, track), freq, cfg);
}

export interface RecordAttemptParams {
  slug: string;
  rubric: Rubric;
  /** Defaults to the hint level logged on the attempt. */
  hintsUsed?: number;
  /** Default to the attempt's latest test run. */
  testsPassed?: number;
  testsTotal?: number;
  weaknesses?: WeaknessObservation[];
  summary?: string;
  now?: Date;
}

export interface RatingChange {
  topic: string;
  isPrimary: boolean;
  before: number;
  after: number;
  delta: number;
  expected: number;
  weight: number;
}

/** What the attempt did to the review queue. */
export interface ReviewOutcome {
  /** scheduled = (re)queued; graduated = removed after clean solving; none = clean solve, never queued. */
  action: 'scheduled' | 'graduated' | 'none';
  /** The schedule when queued. */
  state: ReviewState | null;
  /** Why this attempt counts as a struggle (empty for a clean solve). */
  reasons: string[];
  /** Clean reviews in a row (counts toward graduating). */
  cleanStreak: number;
}

export interface RecordAttemptResult {
  attemptId: number;
  slug: string;
  isReview: boolean;
  outcome: OutcomeResult;
  hintsUsed: number;
  testsPassed: number;
  testsTotal: number;
  solveTimeSec: number;
  activeTimeSec: number;
  changes: RatingChange[];
  overallBefore: number;
  overallAfter: number;
  review: ReviewOutcome;
  weaknesses: WeaknessChange[];
}

/** The single write path for a finished attempt: outcome, Elo, history, weaknesses, review queue. */
export function recordAttempt(db: DB, cfg: PrepConfig, params: RecordAttemptParams): RecordAttemptResult {
  const now = params.now ?? new Date();
  const ts = now.toISOString();
  const problem = getProblem(db, params.slug);
  const attempt = requireOpenAttempt(db, params.slug);
  const track = problem.track;

  const hintsUsed = normalizeHints(Math.max(params.hintsUsed ?? 0, attempt.hintsUsed), cfg);
  const testsPassed = params.testsPassed ?? attempt.testsPassed ?? 0;
  const testsTotal = params.testsTotal ?? attempt.testsTotal ?? 0;
  const outcome = computeOutcome({ rubric: params.rubric, testsPassed, testsTotal, hintsUsed }, cfg);
  const solveTimeSec = elapsedSec(attempt.startedAt, now);

  return db.transaction((): RecordAttemptResult => {
    const activeTimeSec = finishActiveTime(db, cfg, attempt, now);
    const { changes, overallBefore, overallAfter } = applyRatingUpdate(db, cfg, problem, attempt, outcome.score, ts);

    db.prepare(
      `UPDATE attempts SET status = 'completed', finished_at = ?, solve_time_sec = ?, active_time_sec = ?, hints_used = ?,
         tests_passed = ?, tests_total = ?, rubric = ?, outcome_score = ?, tutor_summary = ? WHERE id = ?`,
    ).run(
      ts,
      solveTimeSec,
      activeTimeSec,
      hintsUsed,
      testsPassed,
      testsTotal,
      JSON.stringify({ input: params.rubric, components: outcome.components, raw: outcome.raw, cap: outcome.cap }),
      outcome.score,
      params.summary ?? null,
      attempt.id,
    );

    // Spaced repetition — only for problems you actually struggled with.
    const prevRow = db
      .prepare(
        `SELECT interval_days AS intervalDays, ease, due_date AS dueDate, last_outcome AS lastOutcome,
                reviews_count AS reviewsCount, reason, clean_streak AS cleanStreak FROM review_queue WHERE problem_slug = ?`,
      )
      .get(problem.slug) as (ReviewState & { reason: string | null; cleanStreak: number }) | undefined;
    const reasons = struggleReasons(
      {
        outcome: outcome.score,
        hintsUsed,
        testsPassed,
        testsTotal,
        approach: params.rubric.approach,
        independence: params.rubric.independence,
        timeOptimality: params.rubric.timeOptimality,
        spaceOptimality: params.rubric.spaceOptimality,
      },
      cfg,
    );
    const upsert = db.prepare(
      `INSERT INTO review_queue (problem_slug, due_date, interval_days, ease, last_outcome, reviews_count, reason, clean_streak)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(problem_slug) DO UPDATE SET due_date = excluded.due_date, interval_days = excluded.interval_days,
         ease = excluded.ease, last_outcome = excluded.last_outcome, reviews_count = excluded.reviews_count,
         reason = excluded.reason, clean_streak = excluded.clean_streak`,
    );
    const dequeue = () => db.prepare('DELETE FROM review_queue WHERE problem_slug = ?').run(problem.slug);
    let review: ReviewOutcome;
    if (reasons.length) {
      const state = scheduleReview(prevRow ?? null, outcome.score, attempt.isReview, now, cfg);
      upsert.run(problem.slug, state.dueDate, state.intervalDays, state.ease, state.lastOutcome, state.reviewsCount, reasons.join('; '), 0);
      review = { action: 'scheduled', state, reasons, cleanStreak: 0 };
    } else if (prevRow && attempt.isReview && prevRow.cleanStreak + 1 < cfg.spacedRepetition.graduateAfterCleanReviews) {
      // Clean review, but more clean ones are required before it leaves the queue.
      const state = scheduleReview(prevRow, outcome.score, true, now, cfg);
      const streak = prevRow.cleanStreak + 1;
      upsert.run(problem.slug, state.dueDate, state.intervalDays, state.ease, state.lastOutcome, state.reviewsCount, prevRow.reason, streak);
      review = { action: 'scheduled', state, reasons, cleanStreak: streak };
    } else if (prevRow) {
      dequeue(); // solved it cleanly: no more reviews needed
      review = { action: 'graduated', state: null, reasons, cleanStreak: prevRow.cleanStreak + (attempt.isReview ? 1 : 0) };
    } else {
      review = { action: 'none', state: null, reasons, cleanStreak: 0 };
    }

    const weaknesses = applyWeaknessObservations(db, cfg, track, attempt.id, params.weaknesses ?? [], now);

    return {
      attemptId: attempt.id,
      slug: problem.slug,
      isReview: attempt.isReview,
      outcome,
      hintsUsed,
      testsPassed,
      testsTotal,
      solveTimeSec,
      activeTimeSec,
      changes,
      overallBefore,
      overallAfter,
      review,
      weaknesses,
    };
  })();
}

/**
 * Rescoring: replays every finished attempt of the track, oldest first, with the current config — outcomes from the
 * stored rubric, then topic ratings, change rows and rating history. Run after changing the rating model or its
 * constants. Review schedules are left as they are.
 */
export function rescoreRatings(db: DB, cfg: PrepConfig, track: Track): { attempts: number; overall: number } {
  return db.transaction(() => {
    db.prepare('DELETE FROM attempt_rating_changes WHERE topic_id IN (SELECT id FROM topics WHERE track = ?)').run(track);
    db.prepare('DELETE FROM rating_history WHERE track = ?').run(track);
    db.prepare('UPDATE ratings SET rating = ?, attempts_count = 0, last_updated = NULL WHERE track = ?').run(cfg.rating.initial, track);
    const rows = db
      .prepare(
        `SELECT a.id, a.rubric FROM attempts a JOIN problems p ON p.slug = a.problem_slug
         WHERE p.track = ? AND a.status IN ('completed', 'abandoned') ORDER BY a.finished_at, a.id`,
      )
      .all(track) as { id: number; rubric: string | null }[];
    const saveOutcome = db.prepare('UPDATE attempts SET rubric = ?, outcome_score = ? WHERE id = ?');
    for (const row of rows) {
      const attempt = getAttempt(db, row.id);
      let score = cfg.rating.abandonOutcome;
      if (attempt.status === 'completed') {
        score = attempt.outcomeScore ?? 0;
        const stored = row.rubric ? (JSON.parse(row.rubric) as { input?: Rubric }) : null;
        if (stored?.input) {
          const outcome = computeOutcome(
            { rubric: stored.input, testsPassed: attempt.testsPassed ?? 0, testsTotal: attempt.testsTotal ?? 0, hintsUsed: attempt.hintsUsed },
            cfg,
          );
          score = outcome.score;
          const json = { ...stored, components: outcome.components, raw: outcome.raw, cap: outcome.cap };
          saveOutcome.run(JSON.stringify(json), score, attempt.id);
        }
      }
      applyRatingUpdate(db, cfg, getProblem(db, attempt.problemSlug), attempt, score, attempt.finishedAt!);
    }
    return { attempts: rows.length, overall: computeOverallRating(db, cfg, track) };
  })();
}

/**
 * Rating write shared by recordAttempt and abandonAttempt: primary topic at full weight, secondary topics at
 * secondaryTopicWeight (both scaled by reviewWeight for a review), plus rating history rows. Call inside a transaction.
 */
function applyRatingUpdate(
  db: DB,
  cfg: PrepConfig,
  problem: ProblemRow,
  attempt: AttemptRow,
  score: number,
  ts: string,
): { changes: RatingChange[]; overallBefore: number; overallAfter: number } {
  const track = problem.track;
  const overallBefore = computeOverallRating(db, cfg, track);

  // Elo updates: primary topic at full weight, secondary topics at reduced weight.
  const targets: { name: string; isPrimary: boolean }[] = [
    { name: problem.topic, isPrimary: true },
    ...problem.secondaryTopics
      .filter((t) => t.toLowerCase() !== problem.topic.toLowerCase())
      .map((name) => ({ name, isPrimary: false })),
  ];
  const getRating = db.prepare(
    `SELECT r.topic_id AS topicId, t.name, r.rating, r.attempts_count AS attempts
     FROM ratings r JOIN topics t ON t.id = r.topic_id WHERE t.track = ? AND lower(t.name) = lower(?)`,
  );
  const setRating = db.prepare(
    'UPDATE ratings SET rating = ?, attempts_count = attempts_count + ?, last_updated = ? WHERE topic_id = ?',
  );
  const insChange = db.prepare(
    `INSERT INTO attempt_rating_changes (attempt_id, topic_id, is_primary, weight, expected, rating_before, rating_after)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  // Earlier attempts in the topic, oldest first (this attempt has no change row yet).
  const pastObservations = db.prepare(
    `SELECT c.weight, p.difficulty_rating AS problemRating,
            CASE WHEN a.status = 'abandoned' THEN ? ELSE a.outcome_score END AS outcome
     FROM attempt_rating_changes c JOIN attempts a ON a.id = c.attempt_id JOIN problems p ON p.slug = a.problem_slug
     WHERE c.topic_id = ? ORDER BY a.finished_at, a.id`,
  );
  const insHistory = db.prepare(
    'INSERT INTO rating_history (track, topic_id, rating, recorded_at, attempt_id) VALUES (?, ?, ?, ?, ?)',
  );

  const changes: RatingChange[] = [];
  for (const target of targets) {
    const r = getRating.get(track, target.name) as
      | { topicId: number; name: string; rating: number; attempts: number }
      | undefined;
    if (!r) continue; // unknown secondary tag: ignore rather than fail the whole record
    const weight = updateWeight(target.isPrimary, attempt.isReview, cfg);
    const observations = [
      ...(pastObservations.all(cfg.rating.abandonOutcome, r.topicId) as Observation[]),
      { problemRating: problem.difficultyRating, outcome: score, weight },
    ];
    const after = performanceRating(observations, cfg);
    const expected = Math.round(expectedScore(problem.difficultyRating, r.rating) * 1e4) / 1e4;
    setRating.run(after, target.isPrimary ? 1 : 0, ts, r.topicId);
    insChange.run(attempt.id, r.topicId, target.isPrimary ? 1 : 0, weight, expected, r.rating, after);
    insHistory.run(track, r.topicId, after, ts, attempt.id);
    changes.push({
      topic: r.name,
      isPrimary: target.isPrimary,
      before: r.rating,
      after,
      delta: Math.round((after - r.rating) * 100) / 100,
      expected,
      weight,
    });
  }

  const overallAfter = computeOverallRating(db, cfg, track);
  insHistory.run(track, null, overallAfter, ts, attempt.id);
  return { changes, overallBefore, overallAfter };
}

/** Per-problem status for selection and dashboards: the problems of one sheet, or every problem of a track. */
export function problemStatuses(
  db: DB,
  scope: { sheet: string } | { track: Track },
): { slug: string; status: 'unsolved' | 'in_progress' | 'abandoned' | 'failed' | 'solved'; lastAbandonedAt: string | null }[] {
  const [from, arg] =
    'sheet' in scope
      ? ['sheet_problems x LEFT JOIN attempts a ON a.problem_slug = x.slug WHERE x.sheet = ?', scope.sheet]
      : ['problems x LEFT JOIN attempts a ON a.problem_slug = x.slug WHERE x.track = ?', scope.track];
  const rows = db
    .prepare(
      `SELECT x.slug,
         MAX(CASE WHEN a.status = 'completed' AND a.tests_total > 0 AND a.tests_passed = a.tests_total THEN 1 ELSE 0 END) AS solved,
         MAX(CASE WHEN a.status = 'in_progress' THEN 1 ELSE 0 END) AS inProgress,
         MAX(CASE WHEN a.status = 'completed' THEN 1 ELSE 0 END) AS completed,
         MAX(CASE WHEN a.status = 'abandoned' THEN a.finished_at END) AS lastAbandonedAt
       FROM ${from} GROUP BY x.slug`,
    )
    .all(arg) as { slug: string; solved: number; inProgress: number; completed: number; lastAbandonedAt: string | null }[];
  return rows.map((r) => ({
    slug: r.slug,
    status: r.solved
      ? 'solved'
      : r.inProgress
        ? 'in_progress'
        : r.completed
          ? 'failed'
          : r.lastAbandonedAt
            ? 'abandoned'
            : 'unsolved',
    lastAbandonedAt: r.lastAbandonedAt,
  }));
}

export interface PruneResult {
  removed: { slug: string }[];
  kept: { slug: string; reasons: string[] }[];
}

/**
 * Applies the struggle rule to problems already in the review queue (queued before reviews were limited to
 * struggles): each entry is judged by the problem's latest recorded attempt; clean ones are removed.
 */
export function pruneReviewQueue(db: DB, cfg: PrepConfig, opts: { dryRun?: boolean } = {}): PruneResult {
  const rows = db
    .prepare(
      `SELECT q.problem_slug AS slug, a.outcome_score AS outcome, a.hints_used AS hintsUsed, a.tests_passed AS testsPassed,
              a.tests_total AS testsTotal, a.rubric
       FROM review_queue q
       JOIN attempts a ON a.id = (SELECT id FROM attempts WHERE problem_slug = q.problem_slug AND status = 'completed'
                                  ORDER BY id DESC LIMIT 1)`,
    )
    .all() as { slug: string; outcome: number; hintsUsed: number; testsPassed: number | null; testsTotal: number | null; rubric: string | null }[];
  const result: PruneResult = { removed: [], kept: [] };
  for (const r of rows) {
    let input: { approach?: number; independence?: number; timeOptimality?: number; spaceOptimality?: number } = {};
    try {
      input = r.rubric ? (JSON.parse(r.rubric).input ?? {}) : {};
    } catch {
      /* unreadable rubric: judge on outcome, hints and tests */
    }
    const reasons = struggleReasons(
      {
        outcome: r.outcome,
        hintsUsed: r.hintsUsed,
        testsPassed: r.testsPassed ?? 0,
        testsTotal: r.testsTotal ?? 0,
        approach: input.approach,
        independence: input.independence,
        timeOptimality: input.timeOptimality,
        spaceOptimality: input.spaceOptimality,
      },
      cfg,
    );
    if (reasons.length) result.kept.push({ slug: r.slug, reasons });
    else result.removed.push({ slug: r.slug });
  }
  if (!opts.dryRun) {
    db.transaction(() => {
      for (const r of result.removed) db.prepare('DELETE FROM review_queue WHERE problem_slug = ?').run(r.slug);
      for (const k of result.kept) db.prepare('UPDATE review_queue SET reason = ? WHERE problem_slug = ?').run(k.reasons.join('; '), k.slug);
    })();
  }
  return result;
}
