import { beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../config';
import { openDb, seed, setPreference, type DB } from '../db';
import { importSheet, loadSheet } from '../catalog';
import { abandonAttempt, getAttempt, recordAttempt, recordHint, recordTestRun, startAttempt } from '../attempts';
import { activeSeconds, recordActivity } from '../activity';
import { computeForecast, parseTargetDate, type ForecastInput } from '../forecast';
import { getStats, listAttempts } from '../queries';

const cfg = loadConfig();
const now = new Date(2026, 10, 27, 12); // Nov 27 2026, local noon
const daysAgo = (d: number, h = 0) => new Date(now.getTime() - d * 864e5 + h * 36e5).toISOString();
const min = (m: number) => m * 60_000;
const perfect = { timeOptimality: 1, spaceOptimality: 1, approach: 1, codeQuality: 1, communication: 1 };

const levels = cfg.rating.labels;
const input = (o: Partial<ForecastInput>): ForecastInput => ({
  history: [],
  current: 1200,
  levels,
  historyStart: daysAgo(60),
  now,
  targetDate: null,
  ...o,
});
/** One attempt per entry: [days ago, overall rating after it]. */
const hist = (...pts: [number, number][]) => pts.map(([d, rating]) => ({ at: daysAgo(d), rating }));
/** 8 attempts over the last 28 days climbing 1200 → 1280 (+10 per problem, 2 a week). */
const steady = hist([27, 1210], [24, 1220], [20, 1230], [17, 1240], [13, 1250], [10, 1260], [6, 1270], [3, 1280]);

describe('activeSeconds', () => {
  const t0 = '2026-11-01T10:00:00.000Z';
  const at = (m: number) => new Date(Date.parse(t0) + min(m)).toISOString();

  it('sums gaps up to the idle limit and drops longer breaks', () => {
    // start, 10 min, 15 min, (overnight) 900 min, 905 min = end
    expect(activeSeconds(t0, [at(10), at(15), at(900)], at(905), 20 * 60)).toBe((10 + 5 + 5) * 60);
  });

  it('ignores events outside the range and handles an empty range', () => {
    expect(activeSeconds(t0, [at(-5), at(50)], at(10), 20 * 60)).toBe(600);
    expect(activeSeconds(t0, [], t0, 20 * 60)).toBe(0);
  });

  it('counts nothing when start and end are a long break apart with no activity', () => {
    expect(activeSeconds(t0, [], at(60 * 24 * 15), 20 * 60)).toBe(0);
  });
});

describe('computeForecast (readiness)', () => {
  it('needs a few attempts before projecting', () => {
    const f = computeForecast(input({ history: hist([3, 1220], [1, 1240]), current: 1240 }), cfg);
    expect(f.status).toBe('insufficient');
    expect(f.date).toBeNull();
    expect(f.goal).toEqual({ label: 'Interview-ready', rating: 1400 });
  });

  it('projects problems needed from the rating gain per problem, and the date from the pace', () => {
    // 120 to go at +10/problem = 12 problems; 2/week → 42 days.
    const f = computeForecast(input({ history: steady, current: 1280 }), cfg);
    expect(f).toMatchObject({ status: 'ok', toGo: 120, gainPerProblem: 10, problemsNeeded: 12, perWeek: 2 });
    expect(f.date).toBe('2027-01-08');
    expect(f.early! < f.date!).toBe(true);
    expect(f.late! > f.date!).toBe(true);
    expect(f.atOnePerDay).toBe('2026-12-09');
  });

  it('measures gain from the rating at the start of the window', () => {
    const f = computeForecast(input({ history: [...hist([40, 1260]), ...steady.map((p) => ({ ...p, rating: p.rating + 60 }))], current: 1340 }), cfg);
    // started the window at 1260, now 1340 over 8 attempts → +10/problem
    expect(f.gainPerProblem).toBe(10);
  });

  it('uses at least minSpanDays when you started recently', () => {
    const f = computeForecast(input({ history: hist([1, 1220], [1, 1240], [0, 1250]), current: 1250, historyStart: daysAgo(2) }), cfg);
    expect(f.spanDays).toBe(cfg.forecast.minSpanDays);
    expect(f.perWeek).toBe(3);
  });

  it('reports a stall with no attempts in the window, or no rating gain', () => {
    const idle = computeForecast(input({ history: hist([80, 1220], [70, 1240], [60, 1260]), current: 1260 }), cfg);
    expect(idle).toMatchObject({ status: 'stalled', daysSinceLastAttempt: 60, date: null });
    const flat = computeForecast(input({ history: steady.map((p) => ({ ...p, rating: 1190 })), current: 1190 }), cfg);
    expect(flat.status).toBe('stalled');
  });

  it('has no goal at the top level', () => {
    const f = computeForecast(input({ history: steady, current: 1850 }), cfg);
    expect(f).toMatchObject({ status: 'top', goal: null, atOnePerDay: null });
  });

  it('compares against a target date', () => {
    const behind = computeForecast(input({ history: steady, current: 1280, targetDate: '2026-12-25' }), cfg).target!;
    expect(behind).toMatchObject({ daysLeft: 28, passed: false, onTrack: false, requiredPerWeek: 3 });
    const ahead = computeForecast(input({ history: steady, current: 1280, targetDate: '2027-03-01' }), cfg).target!;
    expect(ahead.onTrack).toBe(true);
    const passed = computeForecast(input({ history: steady, current: 1280, targetDate: '2026-11-01' }), cfg).target!;
    expect(passed).toMatchObject({ passed: true, requiredPerWeek: null });
  });

  it('keeps the last rating of each day for the chart', () => {
    const f = computeForecast(input({ history: hist([3, 1210], [1, 1220], [1, 1230]), current: 1230 }), cfg);
    expect(f.history.map((h) => h.rating)).toEqual([1210, 1230]);
  });
});

describe('parseTargetDate', () => {
  it('accepts real dates and clears with none', () => {
    expect(parseTargetDate('2027-02-28')).toBe('2027-02-28');
    expect(parseTargetDate('none')).toBeNull();
    expect(() => parseTargetDate('2027-02-30')).toThrow();
    expect(() => parseTargetDate('next week')).toThrow();
  });
});

describe('active time on attempts', () => {
  let db: DB;
  const t0 = new Date(2026, 10, 20, 9);
  const at = (m: number) => new Date(t0.getTime() + min(m));

  beforeEach(() => {
    db = openDb(':memory:');
    seed(db, cfg, t0);
    importSheet(db, cfg, loadSheet('neetcode150'));
  });

  it('records active time, not wall-clock time, when an attempt spans days', () => {
    startAttempt(db, 'two-sum', { now: at(0) });
    recordActivity(db, 'two-sum', 'edit', at(8));
    recordHint(db, cfg, 'two-sum', 1, at(14));
    recordTestRun(db, 'two-sum', 10, 10, at(25));
    // Left open overnight, then submitted the next morning after a quick re-run.
    recordTestRun(db, 'two-sum', 10, 10, at(60 * 22));
    const r = recordAttempt(db, cfg, { slug: 'two-sum', rubric: perfect, now: at(60 * 22 + 3) });
    expect(r.solveTimeSec).toBe((60 * 22 + 3) * 60);
    expect(r.activeTimeSec).toBe((25 + 3) * 60);
    expect(getAttempt(db, r.attemptId).activeTimeSec).toBe((25 + 3) * 60);
  });

  it('throttles frequent events and ignores activity with no open attempt', () => {
    startAttempt(db, 'two-sum', { now: at(0) });
    for (let s = 5; s < 120; s += 5) recordActivity(db, 'two-sum', 'edit', new Date(t0.getTime() + s * 1000));
    const n = (db.prepare('SELECT COUNT(*) AS n FROM attempt_activity').get() as { n: number }).n;
    expect(n).toBeLessThanOrEqual(5);
    expect(recordActivity(db, 'valid-anagram', 'edit', at(1))).toBe(false);
  });

  it('shows live active time for an open attempt and stores it on abandon', () => {
    startAttempt(db, 'two-sum', { now: at(0) });
    recordActivity(db, 'two-sum', 'focus', at(10));
    const [open] = listAttempts(db, { status: 'in_progress', cfg });
    expect(open).toMatchObject({ activeTimeSec: 600, lastActivityAt: at(10).toISOString() });
    const a = abandonAttempt(db, cfg, 'two-sum', { now: at(12) });
    expect(a.activeTimeSec).toBe(720);
  });

  it('feeds stats: forecast, target date and average active time', () => {
    setPreference(db, 'target_date', '2027-06-30');
    for (const [i, slug] of ['two-sum', 'valid-anagram', 'contains-duplicate'].entries()) {
      startAttempt(db, slug, { now: at(i * 60) });
      recordTestRun(db, slug, 5, 5, at(i * 60 + 10));
      recordAttempt(db, cfg, { slug, rubric: perfect, now: at(i * 60 + 20) });
    }
    const s = getStats(db, cfg, at(60 * 24));
    expect(s.forecast).toMatchObject({ status: 'ok', goal: { label: 'Interview-ready', rating: 1400 }, attemptsInWindow: 3 });
    expect(s.forecast.problemsNeeded).toBeGreaterThan(0);
    expect(s.forecast.target?.date).toBe('2027-06-30');
    expect(s.activeTime.easy).toEqual({ avgMinutes: 20, attempts: 3 });
  });
});
