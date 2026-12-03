import type { Difficulty, PrepConfig } from './config';

/**
 * solved     – a completed attempt passed all tests
 * failed     – completed but never passed all tests (comes back via the review queue)
 * abandoned  – only abandoned attempts; still unsolved and eligible again
 * in_progress – currently open attempt
 * unsolved   – never attempted
 */
export type ProblemStatus = 'unsolved' | 'in_progress' | 'abandoned' | 'failed' | 'solved';

export interface ProblemInfo {
  slug: string;
  title: string;
  topic: string;
  difficulty: Difficulty;
  /** The problem's rating (its difficulty as an opponent). */
  rating: number;
  /** Catalog order (earliest position on any sheet): the tie-break between equally fitting problems. */
  order: number;
  status: ProblemStatus;
  /** ISO timestamp of the most recent abandonment, if any. */
  lastAbandonedAt?: string | null;
}

export interface TopicStat {
  topic: string;
  rating: number;
  attempts: number;
  /** How often the topic shows up in interviews (config frequencyWeight). */
  frequency: number;
}

export interface DueReview {
  slug: string;
  dueDate: string;
}

export interface SelectionInput {
  problems: ProblemInfo[];
  topicStats: TopicStat[];
  /** Sorted by due date, oldest first. */
  dueReviews: DueReview[];
  reviewsServedThisSession: number;
  /** Problems not to serve now (e.g. abandoned earlier this session). */
  excludeSlugs: string[];
  /** Topics of the latest finished attempts, newest first: the next problem avoids repeating them. */
  recentTopics: string[];
  filter?: { topic?: string; difficulty?: Difficulty };
  /** Allow reviews beyond the per-session cap ("give me more reviews"). */
  extraReviews?: boolean;
}

/** review = spaced repetition; skill = picked for readiness; requested = the user asked for a topic. */
export type SelectionKind = 'review' | 'skill' | 'requested';

export interface Selection {
  slug: string;
  title: string;
  topic: string;
  difficulty: Difficulty;
  kind: SelectionKind;
  isReview: boolean;
  /** Why it was picked. For `skill` picks it never names the topic: recognising the pattern is part of the test. */
  reason: string;
}

const ELIGIBLE: ProblemStatus[] = ['unsolved', 'abandoned'];

function abandonedNote(p: ProblemInfo): string {
  if (p.status !== 'abandoned') return '';
  const when = p.lastAbandonedAt ? ` on ${p.lastAbandonedAt.slice(0, 10)}` : '';
  return ` You abandoned this one${when}, so it's still unsolved.`;
}

/**
 * Picks the next problem for skill, not for a list:
 * 1. a due spaced-repetition review (capped per session);
 * 2. otherwise the topic whose improvement would raise overall readiness most — interview frequency × the gap
 *    between its rating and the top level — skipping the topics of the last `selection.interleave` attempts so
 *    practice is mixed, as in a real interview;
 * 3. in that topic, the problem rated closest to the topic rating + `selection.stretch` (a stretch you can
 *    usually win), which moves you from easies to mediums to hards as the rating grows.
 */
export function selectNext(input: SelectionInput, cfg: PrepConfig): Selection | null {
  const exclude = new Set(input.excludeSlugs);
  const bySlug = new Map(input.problems.map((p) => [p.slug, p]));
  const stats = new Map(input.topicStats.map((t) => [t.topic, t]));
  const ratingOf = (topic: string) => stats.get(topic)?.rating ?? cfg.rating.initial;

  const finish = (p: ProblemInfo, kind: SelectionKind, reason: string): Selection => ({
    slug: p.slug,
    title: p.title,
    topic: p.topic,
    difficulty: p.difficulty,
    kind,
    isReview: kind === 'review',
    reason,
  });

  const eligible = (p: ProblemInfo) =>
    ELIGIBLE.includes(p.status) && !exclude.has(p.slug) && (!input.filter?.difficulty || p.difficulty === input.filter.difficulty);
  /** The eligible problem in a topic that best fits its rating + stretch. */
  const bestFit = (topic: string) => {
    const aim = ratingOf(topic) + cfg.selection.stretch;
    return input.problems
      .filter((p) => p.topic === topic && eligible(p))
      .sort((a, b) => Math.abs(a.rating - aim) - Math.abs(b.rating - aim) || a.order - b.order)[0];
  };

  // 1. Due spaced-repetition reviews (capped per session, skipped when a topic is requested).
  const reviewCapOk = input.extraReviews || input.reviewsServedThisSession < cfg.selection.maxReviewsPerSession;
  if (!input.filter?.topic && reviewCapOk) {
    for (const r of input.dueReviews) {
      const p = bySlug.get(r.slug);
      if (!p || exclude.has(p.slug)) continue;
      return finish(p, 'review', `Spaced-repetition review due since ${r.dueDate}.`);
    }
  }

  // Explicit topic request.
  if (input.filter?.topic) {
    const p = bestFit(input.filter.topic);
    if (!p) return null;
    return finish(p, 'requested', `${p.topic} (requested), ${p.difficulty} to match your rating there (${Math.round(ratingOf(p.topic))}).${abandonedNote(p)}`);
  }

  // 2. The topic with the most readiness to gain, interleaved.
  const ceiling = cfg.rating.labels.length ? cfg.rating.labels[cfg.rating.labels.length - 1].min : cfg.rating.initial + 600;
  const topics = input.topicStats
    .map((t, i) => ({ t, i, priority: t.frequency * (ceiling - t.rating), problem: bestFit(t.topic) }))
    .filter((x) => x.problem)
    .sort((a, b) => b.priority - a.priority || a.t.attempts - b.t.attempts || a.i - b.i);
  const recent = new Set(input.recentTopics.slice(0, cfg.selection.interleave));
  const pick = topics.find((x) => !recent.has(x.t.topic)) ?? topics[0];
  if (!pick) return null;
  const { t, problem } = pick;
  const where = t.frequency >= 0.8 ? 'a frequent interview area' : t.frequency >= 0.5 ? 'a common interview area' : 'a less frequent area';
  const evidence = t.attempts ? `you're at ${Math.round(t.rating)}` : "you haven't been tested yet";
  return finish(
    problem!,
    'skill',
    `Picked for readiness: ${where} where ${evidence}; difficulty matched to your level there.${abandonedNote(problem!)}`,
  );
}
