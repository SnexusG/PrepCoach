import type { PrepConfig } from './config';

/**
 * Rubric scores supplied by the tutor, each in [0, 1].
 * - correctness: only used when there are no test results (e.g. a verbal review);
 *   otherwise correctness is derived from tests passed.
 * - independence: optional tutor judgement (e.g. needed heavy steering without formal hints);
 *   it is always further scaled down by hints used. Defaults to 1.
 * - timeOptimality / spaceOptimality: 1 = the coded solution matches the best known time (space) complexity;
 *   anything below 1 also caps the outcome (rating.nonOptimalCaps).
 */
export interface Rubric {
  correctness?: number;
  timeOptimality: number;
  spaceOptimality: number;
  approach: number;
  codeQuality: number;
  communication: number;
  independence?: number;
}

export interface OutcomeInput {
  rubric: Rubric;
  testsPassed: number;
  testsTotal: number;
  hintsUsed: number;
}

export interface OutcomeResult {
  /** Final outcome in [0, 1] after the hint cap. */
  score: number;
  /** Weighted score before the hint cap. */
  raw: number;
  /** Max achievable outcome at this hint level. */
  cap: number;
  components: Required<Rubric>;
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number) => clamp(Number.isFinite(x) ? x : 0, 0, 1);
const round = (x: number, digits = 4) => Math.round(x * 10 ** digits) / 10 ** digits;

export function maxHintLevel(cfg: PrepConfig): number {
  return cfg.rating.hintCaps.length - 1;
}

export function normalizeHints(hints: number, cfg: PrepConfig): number {
  return clamp(Math.round(hints), 0, maxHintLevel(cfg));
}

export function hintCap(hints: number, cfg: PrepConfig): number {
  return cfg.rating.hintCaps[normalizeHints(hints, cfg)];
}

/** All tests must pass for full credit; partial passes are scaled by partialCorrectnessFactor. */
export function computeCorrectness(
  testsPassed: number,
  testsTotal: number,
  cfg: PrepConfig,
  fallback?: number,
): number {
  if (testsTotal <= 0) return clamp01(fallback ?? 0);
  const ratio = clamp01(testsPassed / testsTotal);
  return ratio === 1 ? 1 : ratio * cfg.rating.partialCorrectnessFactor;
}

/** Max outcome after tutor steering without formal hints: 1 at independence 1, `steeringCapFloor` at 0. */
export function steeringCap(independence: number | undefined, cfg: PrepConfig): number {
  const floor = cfg.rating.steeringCapFloor;
  return floor + (1 - floor) * clamp01(independence ?? 1);
}

/** Max outcome when tests fail: failedTestsCap × pass ratio, so code that doesn't work can't outscore a coin flip. */
export function failedTestsCap(testsPassed: number, testsTotal: number, cfg: PrepConfig): number {
  if (testsTotal <= 0 || testsPassed >= testsTotal) return 1;
  return cfg.rating.failedTestsCap * clamp01(testsPassed / testsTotal);
}

/** Max outcome for a solution that isn't optimal: in an interview the complexity of the code you wrote is what counts. */
export function nonOptimalCap(timeOptimality: number, spaceOptimality: number, cfg: PrepConfig): number {
  const c = cfg.rating.nonOptimalCaps;
  return Math.min(timeOptimality < 1 ? c.time : 1, spaceOptimality < 1 ? c.space : 1);
}

export function computeIndependence(hints: number, cfg: PrepConfig, tutorScore = 1): number {
  const h = normalizeHints(hints, cfg);
  return clamp01(tutorScore) * (1 - h / maxHintLevel(cfg));
}

export function computeOutcome(input: OutcomeInput, cfg: PrepConfig): OutcomeResult {
  const w = cfg.rating.rubricWeights;
  const components: Required<Rubric> = {
    correctness: computeCorrectness(input.testsPassed, input.testsTotal, cfg, input.rubric.correctness),
    timeOptimality: clamp01(input.rubric.timeOptimality),
    spaceOptimality: clamp01(input.rubric.spaceOptimality),
    approach: clamp01(input.rubric.approach),
    codeQuality: clamp01(input.rubric.codeQuality),
    communication: clamp01(input.rubric.communication),
    independence: computeIndependence(input.hintsUsed, cfg, input.rubric.independence ?? 1),
  };
  const raw =
    w.correctness * components.correctness +
    w.timeOptimality * components.timeOptimality +
    w.spaceOptimality * components.spaceOptimality +
    w.approach * components.approach +
    w.codeQuality * components.codeQuality +
    w.communication * components.communication +
    w.independence * components.independence;
  const cap = Math.min(
    hintCap(input.hintsUsed, cfg),
    steeringCap(input.rubric.independence, cfg),
    failedTestsCap(input.testsPassed, input.testsTotal, cfg),
    nonOptimalCap(components.timeOptimality, components.spaceOptimality, cfg),
  );
  return { score: round(Math.min(raw, cap)), raw: round(raw), cap, components };
}

/** Probability the learner "beats" the problem: 1/(1+10^((P−T)/400)). */
export function expectedScore(problemRating: number, topicRating: number): number {
  return 1 / (1 + 10 ** ((problemRating - topicRating) / 400));
}

export interface Observation {
  problemRating: number;
  outcome: number;
  /** 1 for the primary topic, secondaryTopicWeight for a secondary one; × reviewWeight for a review. */
  weight: number;
}

/**
 * Topic rating = the rating R whose expected scores against the problems played match the outcomes:
 * Σ wᵢ·(outcomeᵢ − expected(problemᵢ, R)) = 0, solved by bisection. `priorAttempts` phantom attempts scoring 0.5
 * against the initial rating stop a few results from swinging it, and older attempts fade with a half-life of
 * `recencyHalfLife` attempts so improvement shows. `obs` is oldest first.
 */
export function performanceRating(obs: Observation[], cfg: PrepConfig): number {
  const { initial, priorAttempts, recencyHalfLife } = cfg.rating;
  const n = obs.length;
  const all = [
    { problemRating: initial, outcome: 0.5, weight: priorAttempts, age: n },
    ...obs.map((o, i) => ({ ...o, age: n - 1 - i })),
  ];
  let lo = initial - 2000;
  let hi = initial + 2000;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    let f = 0;
    for (const o of all) f += o.weight * 0.5 ** (o.age / recencyHalfLife) * (clamp01(o.outcome) - expectedScore(o.problemRating, mid));
    if (f > 0) lo = mid;
    else hi = mid;
  }
  return round((lo + hi) / 2, 2);
}

/** Weight of an attempt in a topic's rating. */
export function updateWeight(isPrimary: boolean, isReview: boolean, cfg: PrepConfig): number {
  const base = isPrimary ? 1 : cfg.rating.secondaryTopicWeight;
  return isReview ? base * cfg.rating.reviewWeight : base;
}

/** Confidence weight in [minWeight, 1] growing linearly with attempts (shown on the dashboard). */
export function confidenceWeight(attempts: number, cfg: PrepConfig): number {
  const c = cfg.rating.confidence;
  return Math.max(c.minWeight, Math.min(1, attempts / c.fullAttempts));
}

export function isLowConfidence(attempts: number, cfg: PrepConfig): boolean {
  return attempts < cfg.rating.confidence.lowAttempts;
}

export interface TopicRatingInfo {
  topic: string;
  rating: number;
  attempts: number;
}

/**
 * Overall rating = topic ratings averaged by interview frequency. Untouched topics sit at the initial rating and
 * count fully: readiness needs coverage. Uncertainty is already in each topic rating (priorAttempts).
 */
export function overallRating(topics: TopicRatingInfo[], frequencyWeights: Record<string, number>, cfg: PrepConfig): number {
  let num = 0;
  let den = 0;
  for (const t of topics) {
    const w = frequencyWeights[t.topic] ?? 0.5;
    num += w * t.rating;
    den += w;
  }
  return den === 0 ? cfg.rating.initial : round(num / den, 2);
}

export function ratingLabel(rating: number, cfg: PrepConfig): string {
  let label = cfg.rating.labels[0]?.label ?? '';
  for (const l of cfg.rating.labels) if (rating >= l.min) label = l.label;
  return label;
}

