import { describe, expect, it } from 'vitest';
import { loadConfig, validateConfig, type PrepConfig } from '../config';
import {
  computeCorrectness,
  computeIndependence,
  computeOutcome,
  confidenceWeight,
  expectedScore,
  hintCap,
  isLowConfidence,
  overallRating,
  performanceRating,
  ratingLabel,
  updateWeight,
} from '../rating';

const cfg = loadConfig();
const perfect = { timeOptimality: 1, spaceOptimality: 1, approach: 1, codeQuality: 1, communication: 1 };

describe('config', () => {
  it('ships a valid config', () => expect(() => validateConfig(cfg)).not.toThrow());
  it('rejects rubric weights that do not sum to 1', () => {
    const bad: PrepConfig = structuredClone(cfg);
    bad.rating.rubricWeights.correctness = 0.5;
    expect(() => validateConfig(bad)).toThrow(/sum to 1/);
  });
});

describe('outcome score', () => {
  it('perfect solve with no hints scores 1.0', () => {
    const r = computeOutcome({ rubric: perfect, testsPassed: 12, testsTotal: 12, hintsUsed: 0 }, cfg);
    expect(r.score).toBe(1);
    expect(r.cap).toBe(1);
  });

  it('requires all tests for full correctness credit', () => {
    expect(computeCorrectness(12, 12, cfg)).toBe(1);
    expect(computeCorrectness(8, 10, cfg)).toBeCloseTo(0.56); // 0.8 × 0.7
    expect(computeCorrectness(0, 10, cfg)).toBe(0);
  });

  it('weights partial correctness into the outcome, then caps it when tests fail', () => {
    const r = computeOutcome({ rubric: perfect, testsPassed: 8, testsTotal: 10, hintsUsed: 0 }, cfg);
    expect(r.raw).toBeCloseTo(0.25 * 0.56 + 0.75, 4); // 0.89
    expect(r.cap).toBeCloseTo(0.5 * 0.8); // failedTestsCap × pass ratio
    expect(r.score).toBeCloseTo(0.4);
    // a mostly failing solution can't score like a solve, however good the rubric
    expect(computeOutcome({ rubric: perfect, testsPassed: 6, testsTotal: 18, hintsUsed: 0 }, cfg).score).toBeCloseTo(0.5 / 3, 4);
  });

  it('uses tutor correctness only when there are no tests', () => {
    const r = computeOutcome({ rubric: { ...perfect, correctness: 0.5 }, testsPassed: 0, testsTotal: 0, hintsUsed: 0 }, cfg);
    expect(r.components.correctness).toBe(0.5);
  });

  it('scales independence down by hints used', () => {
    expect(computeIndependence(0, cfg)).toBe(1);
    expect(computeIndependence(2, cfg)).toBe(0.5);
    expect(computeIndependence(4, cfg)).toBe(0);
    expect(computeIndependence(1, cfg, 0.8)).toBeCloseTo(0.6);
  });

  it('caps the outcome by hint level', () => {
    expect([0, 1, 2, 3, 4].map((h) => hintCap(h, cfg))).toEqual([1, 0.85, 0.7, 0.5, 0.25]);
    const nudge = computeOutcome({ rubric: perfect, testsPassed: 10, testsTotal: 10, hintsUsed: 1 }, cfg);
    expect(nudge.raw).toBeCloseTo(0.95);
    expect(nudge.score).toBe(0.85);
    const full = computeOutcome({ rubric: perfect, testsPassed: 10, testsTotal: 10, hintsUsed: 4 }, cfg);
    expect(full.score).toBe(0.25);
  });

  it('caps the outcome by tutor steering, between a pattern and an approach hint', () => {
    const steered = computeOutcome({ rubric: { ...perfect, independence: 0.5 }, testsPassed: 10, testsTotal: 10, hintsUsed: 0 }, cfg);
    expect(steered.cap).toBeCloseTo(0.6);
    expect(steered.score).toBeCloseTo(0.6);
    const both = computeOutcome({ rubric: { ...perfect, independence: 0.5 }, testsPassed: 10, testsTotal: 10, hintsUsed: 3 }, cfg);
    expect(both.cap).toBe(0.5); // the stricter cap wins
  });

  it('caps a correct but non-optimal solution: harder for time than for space', () => {
    const score = (timeOptimality: number, spaceOptimality: number) =>
      computeOutcome({ rubric: { ...perfect, timeOptimality, spaceOptimality }, testsPassed: 10, testsTotal: 10, hintsUsed: 0 }, cfg);
    expect(score(1, 1).score).toBe(1);
    expect(score(1, 0.5)).toMatchObject({ cap: 0.65, score: 0.65 }); // optimal time, extra space
    expect(score(0.5, 1)).toMatchObject({ cap: 0.5, score: 0.5 }); // a slower time tier
    expect(score(0.5, 0.5).cap).toBe(0.5);
  });

  it('cap does not raise a weak raw score', () => {
    const r = computeOutcome(
      { rubric: { timeOptimality: 1, spaceOptimality: 1, approach: 0, codeQuality: 0, communication: 0 }, testsPassed: 10, testsTotal: 10, hintsUsed: 1 },
      cfg,
    );
    expect(r.cap).toBe(0.85);
    expect(r.score).toBeCloseTo(0.25 + 0.2 + 0.15); // correctness + time/space optimality + independence 0.2 × 0.75
  });

  it('clamps out-of-range rubric values', () => {
    const r = computeOutcome(
      { rubric: { timeOptimality: 5, spaceOptimality: 1, approach: -1, codeQuality: 1, communication: 1 }, testsPassed: 1, testsTotal: 1, hintsUsed: 0 },
      cfg,
    );
    expect(r.components.timeOptimality).toBe(1);
    expect(r.components.approach).toBe(0);
  });
});

describe('topic rating (performance)', () => {
  const medium = (outcome: number, weight = 1) => ({ problemRating: 1400, outcome, weight });

  it('expected score follows the logistic formula', () => {
    expect(expectedScore(1200, 1200)).toBe(0.5);
    expect(expectedScore(1400, 1200)).toBeCloseTo(0.24025, 4);
    expect(expectedScore(1100, 1200)).toBeCloseTo(0.64007, 4);
  });

  it('starts at the initial rating and ignores a result that matches it', () => {
    expect(performanceRating([], cfg)).toBe(1200);
    expect(performanceRating([{ problemRating: 1200, outcome: 0.5, weight: 1 }], cfg)).toBe(1200);
  });

  it('one great solve moves it, but the prior keeps it from jumping to the problem rating', () => {
    const r = performanceRating([medium(0.93)], cfg);
    expect(r).toBeGreaterThan(1300);
    expect(r).toBeLessThan(1400);
  });

  it('converges to where expected score = your typical outcome', () => {
    // 0.85 on mediums ⇒ 1400 + 400·log10(0.85/0.15) ≈ 1701
    const r = performanceRating(Array.from({ length: 40 }, () => medium(0.85)), cfg);
    expect(r).toBeGreaterThan(1680);
    expect(r).toBeLessThan(1705);
  });

  it('a failed attempt lowers it', () => {
    expect(performanceRating([medium(0)], cfg)).toBeLessThan(1200);
  });

  it('secondary topics and reviews count at reduced weight', () => {
    expect(updateWeight(true, false, cfg)).toBe(1);
    expect(updateWeight(false, false, cfg)).toBe(0.5);
    expect(updateWeight(true, true, cfg)).toBe(0.5);
    expect(updateWeight(false, true, cfg)).toBe(0.25);
    const full = performanceRating([medium(1)], cfg) - 1200;
    const half = performanceRating([medium(1, 0.5)], cfg) - 1200;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(full);
  });

  it('recent attempts count more, so improvement shows', () => {
    const fails = Array.from({ length: 10 }, () => medium(0.2));
    const solves = Array.from({ length: 10 }, () => medium(0.9));
    expect(performanceRating([...fails, ...solves], cfg)).toBeGreaterThan(performanceRating([...solves, ...fails], cfg));
  });
});

describe('overall rating, confidence, labels', () => {
  const freq = Object.fromEntries(cfg.topics.dsa.map((t) => [t.name, t.frequencyWeight]));

  it('is the initial rating with no attempts', () => {
    const topics = cfg.topics.dsa.map((t) => ({ topic: t.name, rating: 1200, attempts: 0 }));
    expect(overallRating(topics, freq, cfg)).toBe(1200);
  });

  it('weights by interview frequency', () => {
    const topics = [
      { topic: 'Trees', rating: 1500, attempts: 10 }, // weight 1.0
      { topic: 'Bit Manipulation', rating: 1000, attempts: 0 }, // weight 0.3
    ];
    const expected = (1500 * 1 + 1000 * 0.3) / 1.3;
    expect(overallRating(topics, freq, cfg)).toBeCloseTo(expected, 1);
  });

  it('confidence grows with attempts and flags low-confidence topics', () => {
    expect(confidenceWeight(0, cfg)).toBe(0.1);
    expect(confidenceWeight(5, cfg)).toBe(0.5);
    expect(confidenceWeight(20, cfg)).toBe(1);
    expect(isLowConfidence(2, cfg)).toBe(true);
    expect(isLowConfidence(3, cfg)).toBe(false);
  });

  it('maps ratings to labels', () => {
    expect(ratingLabel(1150, cfg)).toBe('Beginner');
    expect(ratingLabel(1200, cfg)).toBe('Developing');
    expect(ratingLabel(1399, cfg)).toBe('Developing');
    expect(ratingLabel(1400, cfg)).toBe('Interview-ready');
    expect(ratingLabel(1650, cfg)).toBe('Strong');
    expect(ratingLabel(1800, cfg)).toBe('Expert');
  });
});
