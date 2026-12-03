import { DIFFICULTIES, type Difficulty, type PrepConfig, type Track } from './config';
import { getPreference, type DB } from './db';
import { addDays, toDateString } from './spacedRepetition';

const DAY_MS = 864e5;

export interface RatingPoint {
  /** When the attempt finished. */
  at: string;
  /** Overall rating after it. */
  rating: number;
}

export interface ForecastInput {
  /** Overall rating after each finished attempt, any order. */
  history: RatingPoint[];
  current: number;
  /** Rating levels, ascending `min`. */
  levels: { min: number; label: string }[];
  /** Start of the first attempt on the track: pace isn't measured from before you began. */
  historyStart: string | null;
  now: Date;
  /** Goal date for reaching the next level, YYYY-MM-DD. */
  targetDate: string | null;
}

/** top = already at the top level; insufficient = too few attempts; stalled = no attempts or no rating gain lately. */
export type ForecastStatus = 'top' | 'insufficient' | 'stalled' | 'ok';

export interface ForecastTarget {
  date: string;
  daysLeft: number;
  passed: boolean;
  /** Problems per week needed from today to reach the goal level by the target date (null without a projection). */
  requiredPerWeek: number | null;
  /** Whether the projected date is on or before the target (null when there is no projection). */
  onTrack: boolean | null;
}

export interface Forecast {
  status: ForecastStatus;
  rating: number;
  /** The next level up (null at the top). */
  goal: { label: string; rating: number } | null;
  /** Rating points to the goal. */
  toGo: number;
  /** Days the pace is measured over (the window, or less when you started more recently). */
  spanDays: number;
  /** Finished attempts in the window. */
  attemptsInWindow: number;
  /** Problems per week over the span. */
  perWeek: number;
  /** Average overall rating gained per problem over the span. */
  gainPerProblem: number | null;
  /** Problems still needed at that gain (null without a projection). */
  problemsNeeded: number | null;
  /** Projected date (YYYY-MM-DD) and its early–late range; null without a projection. */
  date: string | null;
  early: string | null;
  /** null when the data can't bound it (a single attempt in the window). */
  late: string | null;
  daysSinceLastAttempt: number | null;
  /** What-if: one problem a day from today. */
  atOnePerDay: string | null;
  target: ForecastTarget | null;
  /** Overall rating at the end of each practice day, for the chart. */
  history: { date: string; rating: number }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const dateAfterDays = (now: Date, days: number) => toDateString(addDays(now, Math.ceil(days)));
const daysBetween = (fromDate: string, toDate: string) =>
  Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / DAY_MS);

/**
 * Projects when the overall rating reaches the next level: rating points still needed ÷ points gained per problem
 * over the recent window = problems needed; ÷ the recent pace (problems a day) = the date. The early–late range
 * comes from √n uncertainty on the number of attempts in the window. Pure: everything comes in through `input`.
 */
export function computeForecast(input: ForecastInput, cfg: PrepConfig): Forecast {
  const f = cfg.forecast;
  const { now, current } = input;
  const today = toDateString(now);
  const points = [...input.history].sort((a, b) => a.at.localeCompare(b.at)).filter((p) => Date.parse(p.at) <= now.getTime());

  const windowStart = now.getTime() - f.windowDays * DAY_MS;
  const since = Math.max(windowStart, input.historyStart ? Date.parse(input.historyStart) : windowStart);
  const spanDays = Math.max(f.minSpanDays, (now.getTime() - since) / DAY_MS);
  const before = points.filter((p) => Date.parse(p.at) < windowStart);
  const n = points.length - before.length;
  const startRating = before.length ? before[before.length - 1].rating : cfg.rating.initial;
  const perDay = n / spanDays;

  const next = input.levels.find((l) => l.min > current) ?? null;
  const goal = next ? { label: next.label, rating: next.min } : null;
  const toGo = goal ? round1(goal.rating - current) : 0;
  const gainPerProblem = n ? (current - startRating) / n : null;

  const last = points.length ? points[points.length - 1] : null;
  const daysSinceLastAttempt = last ? Math.max(0, Math.floor((now.getTime() - Date.parse(last.at)) / DAY_MS)) : null;

  const byDay = new Map<string, number>();
  for (const p of points) byDay.set(toDateString(new Date(p.at)), round1(p.rating));
  const history = [...byDay].map(([date, rating]) => ({ date, rating }));

  const status: ForecastStatus = !goal
    ? 'top'
    : points.length < f.minAttempts
      ? 'insufficient'
      : n === 0 || !gainPerProblem || gainPerProblem <= 0
        ? 'stalled'
        : 'ok';

  let problemsNeeded: number | null = null;
  let date: string | null = null;
  let early: string | null = null;
  let late: string | null = null;
  if (status === 'ok') {
    problemsNeeded = Math.ceil(toGo / gainPerProblem!);
    date = dateAfterDays(now, problemsNeeded / perDay);
    early = dateAfterDays(now, problemsNeeded / ((perDay * (n + Math.sqrt(n))) / n));
    const slow = (n - Math.sqrt(n)) / n;
    late = slow > 0 ? dateAfterDays(now, problemsNeeded / (perDay * slow)) : null;
  }

  let target: ForecastTarget | null = null;
  if (input.targetDate) {
    const daysLeft = daysBetween(today, input.targetDate);
    const passed = daysLeft < 0;
    target = {
      date: input.targetDate,
      daysLeft,
      passed,
      requiredPerWeek: passed || problemsNeeded == null ? null : round1((problemsNeeded / Math.max(1, daysLeft)) * 7),
      onTrack: !goal ? true : date ? date <= input.targetDate : null,
    };
  }

  return {
    status,
    rating: round1(current),
    goal,
    toGo,
    spanDays: round1(spanDays),
    attemptsInWindow: n,
    perWeek: round1(perDay * 7),
    gainPerProblem: gainPerProblem == null ? null : round1(gainPerProblem),
    problemsNeeded,
    date,
    early,
    late,
    daysSinceLastAttempt,
    atOnePerDay: problemsNeeded != null ? dateAfterDays(now, problemsNeeded) : null,
    target,
    history,
  };
}

export interface ActiveTimeStat {
  /** Average active minutes over attempts with tracked time; null when there are none yet. */
  avgMinutes: number | null;
  attempts: number;
}

/** Average active time of completed first attempts, per difficulty (attempts from before tracking are skipped). */
export function activeTimeByDifficulty(db: DB, track: Track): Record<Difficulty, ActiveTimeStat> {
  const rows = db
    .prepare(
      `SELECT p.difficulty, AVG(a.active_time_sec) AS avgSec, COUNT(*) AS n
       FROM attempts a JOIN problems p ON p.slug = a.problem_slug
       WHERE p.track = ? AND a.status = 'completed' AND a.is_review = 0 AND a.active_time_sec IS NOT NULL
       GROUP BY p.difficulty`,
    )
    .all(track) as { difficulty: Difficulty; avgSec: number; n: number }[];
  return Object.fromEntries(
    DIFFICULTIES.map((d) => {
      const r = rows.find((x) => x.difficulty === d);
      return [d, { avgMinutes: r ? Math.round(r.avgSec / 60) : null, attempts: r?.n ?? 0 }];
    }),
  ) as Record<Difficulty, ActiveTimeStat>;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates a YYYY-MM-DD goal date (null clears it). */
export function parseTargetDate(v: string | null): string | null {
  if (v == null || v === '' || /^none$/i.test(v)) return null;
  if (!DATE_RE.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`)) || new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== v) {
    throw new Error(`Target date must be YYYY-MM-DD (got "${v}")`);
  }
  return v;
}

/** Loads the readiness forecast inputs from the database. */
export function getForecast(db: DB, cfg: PrepConfig, opts: { track: Track; current: number; now?: Date }): Forecast {
  const now = opts.now ?? new Date();
  const history = db
    .prepare('SELECT recorded_at AS at, rating FROM rating_history WHERE track = ? AND topic_id IS NULL')
    .all(opts.track) as RatingPoint[];
  const start = db
    .prepare(`SELECT MIN(a.started_at) AS s FROM attempts a JOIN problems p ON p.slug = a.problem_slug WHERE p.track = ?`)
    .get(opts.track) as { s: string | null };
  return computeForecast(
    {
      history,
      current: opts.current,
      levels: cfg.rating.labels,
      historyStart: start.s,
      now,
      targetDate: getPreference(db, 'target_date') || null,
    },
    cfg,
  );
}
