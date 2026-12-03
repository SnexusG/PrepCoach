import { describe, expect, it } from 'vitest';
import { loadConfig } from '../config';
import { selectNext, type ProblemInfo, type SelectionInput, type TopicStat } from '../selection';

const cfg = loadConfig();
const RATING = { easy: 1100, medium: 1400, hard: 1700 } as const;

const P = (slug: string, topic: string, difficulty: ProblemInfo['difficulty'], order: number, status: ProblemInfo['status'] = 'unsolved'): ProblemInfo => ({
  slug,
  title: slug,
  topic,
  difficulty,
  rating: RATING[difficulty],
  order,
  status,
});

const problems: ProblemInfo[] = [
  P('contains-duplicate', 'Arrays & Hashing', 'easy', 1),
  P('group-anagrams', 'Arrays & Hashing', 'medium', 2),
  P('top-k-frequent', 'Arrays & Hashing', 'medium', 3),
  P('3sum', 'Two Pointers', 'medium', 4),
  P('container-water', 'Two Pointers', 'medium', 5),
  P('trapping-rain', 'Two Pointers', 'hard', 6),
  P('valid-palindrome', 'Two Pointers', 'easy', 7),
  P('number-of-islands', 'Graphs', 'medium', 8),
  P('clone-graph', 'Graphs', 'medium', 9),
  P('reverse-bits', 'Bit Manipulation', 'easy', 10),
];

const FREQ: Record<string, number> = { 'Arrays & Hashing': 1, 'Two Pointers': 0.8, Graphs: 1, 'Bit Manipulation': 0.3 };
const stat = (topic: string, rating = 1200, attempts = 0): TopicStat => ({ topic, rating, attempts, frequency: FREQ[topic] });

const base = (over: Partial<SelectionInput> = {}): SelectionInput => ({
  problems,
  topicStats: Object.keys(FREQ).map((t) => stat(t)),
  dueReviews: [],
  reviewsServedThisSession: 0,
  excludeSlugs: [],
  recentTopics: [],
  ...over,
});

describe('selectNext', () => {
  it('starts with the most frequent untested topic, in catalog order, without naming the topic', () => {
    const s = selectNext(base(), cfg)!;
    expect(s).toMatchObject({ slug: 'group-anagrams', kind: 'skill' });
    expect(s.reason).not.toContain('Arrays');
  });

  it('serves a due review first, at most once per session', () => {
    const due = { dueReviews: [{ slug: '3sum', dueDate: '2026-11-07' }] };
    const first = selectNext(base(due), cfg)!;
    expect(first).toMatchObject({ slug: '3sum', kind: 'review', isReview: true });
    const second = selectNext(base({ ...due, reviewsServedThisSession: 1 }), cfg)!;
    expect(second.kind).not.toBe('review');
    const more = selectNext(base({ ...due, reviewsServedThisSession: 1, extraReviews: true }), cfg)!;
    expect(more.kind).toBe('review');
  });

  it('targets the topic with the most readiness to gain: frequency × gap to the top level', () => {
    // Arrays & Hashing is strong (1.0 × 200); Graphs is untested (1.0 × 600); Two Pointers is weak (0.8 × 800 = 640).
    const s = selectNext(
      base({ topicStats: [stat('Arrays & Hashing', 1600, 8), stat('Two Pointers', 1000, 3), stat('Graphs'), stat('Bit Manipulation')] }),
      cfg,
    )!;
    expect(s.topic).toBe('Two Pointers');
  });

  it('interleaves: skips the topics of the last attempts while others have problems', () => {
    const s = selectNext(base({ recentTopics: ['Arrays & Hashing', 'Graphs'] }), cfg)!;
    expect(s.topic).toBe('Two Pointers');
    // only one topic has problems left: it is served even though it was just practised
    const only = problems.map((p) => (p.topic === 'Graphs' ? p : { ...p, status: 'solved' as const }));
    expect(selectNext(base({ problems: only, recentTopics: ['Graphs'] }), cfg)!.topic).toBe('Graphs');
  });

  it('matches difficulty to the topic rating plus a stretch', () => {
    const tp = (rating: number) =>
      selectNext(base({ topicStats: [stat('Two Pointers', rating, 5)], problems: problems.filter((p) => p.topic === 'Two Pointers') }), cfg)!;
    expect(tp(1000).difficulty).toBe('easy'); // aims at 1100
    expect(tp(1300).difficulty).toBe('medium'); // aims at 1400
    expect(tp(1600).difficulty).toBe('hard'); // aims at 1700
  });

  it('skips solved, failed and in-progress problems but re-serves abandoned ones', () => {
    const ps = problems.map((p) =>
      p.slug === 'group-anagrams'
        ? { ...p, status: 'solved' as const }
        : p.slug === 'top-k-frequent'
          ? { ...p, status: 'abandoned' as const, lastAbandonedAt: '2026-11-05T10:00:00Z' }
          : p,
    );
    const s = selectNext(base({ problems: ps }), cfg)!;
    expect(s.slug).toBe('top-k-frequent');
    expect(s.reason).toContain('abandoned');
    expect(s.reason).toContain('2026-11-05');
  });

  it('does not re-serve a problem excluded this session (e.g. just abandoned)', () => {
    const s = selectNext(base({ excludeSlugs: ['group-anagrams'] }), cfg)!;
    expect(s.slug).toBe('top-k-frequent');
  });

  it('honours explicit topic and difficulty filters (and skips reviews)', () => {
    const s = selectNext(base({ dueReviews: [{ slug: '3sum', dueDate: '2026-11-01' }], filter: { topic: 'Graphs' } }), cfg)!;
    expect(s).toMatchObject({ slug: 'number-of-islands', kind: 'requested' });
    const hard = selectNext(base({ filter: { difficulty: 'hard' } }), cfg)!;
    expect(hard.slug).toBe('trapping-rain');
  });

  it('returns null when nothing is left', () => {
    expect(selectNext(base({ problems: problems.map((p) => ({ ...p, status: 'solved' as const })) }), cfg)).toBeNull();
  });
});
