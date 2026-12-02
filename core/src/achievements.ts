/** Badge definitions. Each one finds when (if ever) it was earned by walking history, so they unlock retroactively. */
import type { PrepConfig } from './config';
import { gamificationConfig } from './config';
import type { AchievementContext, HistAttempt } from './gamification';
import { activityByDay, weekStart } from './gamification';
import { addDays, toDateString } from './spacedRepetition';

export type Rarity = 'common' | 'rare' | 'epic';

export interface Unlock {
  at: string | null;
  /** [current, goal] for badges with a count to show while locked. */
  progress?: [number, number];
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: Rarity;
  unlock: (ctx: AchievementContext) => Unlock;
}

/** The n-th item's timestamp, with progress toward n. */
function nth(times: string[], n: number): Unlock {
  return { at: times[n - 1] ?? null, progress: [Math.min(times.length, n), n] };
}

const solved = (ctx: AchievementContext) => ctx.h.attempts.filter((a) => a.solved);
const at = (a: HistAttempt | undefined) => a?.finishedAt ?? null;

/** First time `run` consecutive items satisfy `ok` (best run so far as progress). */
function firstRun(items: HistAttempt[], ok: (a: HistAttempt) => boolean, run: number): Unlock {
  let cur = 0;
  let best = 0;
  for (const a of items) {
    cur = ok(a) ? cur + 1 : 0;
    best = Math.max(best, cur);
    if (cur >= run) return { at: a.finishedAt, progress: [run, run] };
  }
  return { at: null, progress: [best, run] };
}

const localDay = (iso: string) => toDateString(new Date(iso));
/** Whole days from date a to date b (YYYY-MM-DD). */
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86_400_000);

/** Active days (same definition as the streak: a finished attempt or a drill), oldest first. */
function activeDays(ctx: AchievementContext): { date: string; first: string }[] {
  return [...activityByDay(ctx.h)].map(([date, e]) => ({ date, first: e.first })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Finish time of the first solve of each distinct problem. */
function distinctSolves(ctx: AchievementContext): string[] {
  const seen = new Set<string>();
  const firsts: string[] = [];
  for (const a of solved(ctx)) if (!seen.has(a.slug)) seen.add(a.slug) && firsts.push(a.finishedAt);
  return firsts;
}

/** Weeks (Mon-Sun) in a row with at least `perWeek` solves; unlocks on the solve that completes the n-th week. */
function weeklyRun(ctx: AchievementContext, perWeek: number, weeks: number): Unlock {
  const byWeek = new Map<string, string[]>();
  for (const a of solved(ctx)) {
    const w = weekStart(localDay(a.finishedAt));
    byWeek.set(w, [...(byWeek.get(w) ?? []), a.finishedAt]);
  }
  let run = 0;
  let best = 0;
  let prev: string | null = null;
  for (const [w, times] of [...byWeek].sort(([a], [b]) => a.localeCompare(b))) {
    if (times.length < perWeek) {
      run = 0;
      prev = null;
      continue;
    }
    run = prev && daysBetween(prev, w) === 7 ? run + 1 : 1;
    prev = w;
    best = Math.max(best, run);
    if (run >= weeks) return { at: times[perWeek - 1], progress: [weeks, weeks] };
  }
  return { at: null, progress: [best, weeks] };
}

const milestone = (id: string, name: string, icon: string, rarity: Rarity, n: number): AchievementDef => ({
  id,
  name,
  description: `Solve ${n} different problems`,
  icon,
  rarity,
  unlock: (c) => nth(distinctSolves(c), n),
});

const daysLogged = (id: string, name: string, icon: string, rarity: Rarity, n: number): AchievementDef => ({
  id,
  name,
  description: `Practise on ${n} different days (gaps allowed)`,
  icon,
  rarity,
  unlock: (c) => nth(activeDays(c).map((d) => d.first), n),
});

const hourOf = (iso: string) => new Date(iso).getHours();

export function ACHIEVEMENTS(cfg: PrepConfig): AchievementDef[] {
  const g = gamificationConfig(cfg);
  const levelBadges: AchievementDef[] = cfg.rating.labels
    .filter((l) => l.min > cfg.rating.initial)
    .map((l, i) => ({
      id: `level-${l.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: l.label,
      description: `Reach ${l.label} (${l.min}+ overall)`,
      icon: ['🎯', '💪', '👑', '🌟'][i] ?? '🌟',
      rarity: i === 0 ? 'rare' : 'epic',
      unlock: (ctx) => {
        const best = Math.max(cfg.rating.initial, ...ctx.h.overall.map((r) => r.rating));
        return { at: ctx.h.overall.find((r) => r.rating >= l.min)?.at ?? null, progress: [Math.round(best), l.min] };
      },
    }));

  return [
    { id: 'first-blood', name: 'First Blood', description: 'Solve your first problem', icon: '🩸', rarity: 'common', unlock: (c) => nth(solved(c).map((a) => a.finishedAt), 1) },
    { id: 'hardened', name: 'Hardened', description: 'Solve a hard problem', icon: '🪨', rarity: 'rare', unlock: (c) => ({ at: at(solved(c).find((a) => a.difficulty === 'hard')) }) },
    {
      id: 'clean-sheet',
      name: 'Clean Sheet',
      description: 'Solve 5 problems in a row without hints',
      icon: '🧼',
      rarity: 'rare',
      unlock: (c) => firstRun(c.h.attempts.filter((a) => a.status === 'completed'), (a) => a.solved && a.hints === 0, 5),
    },
    {
      id: 'speedrunner',
      name: 'Speedrunner',
      description: `Solve a medium in under ${Math.round(g.parMinutes.medium / 2)} active minutes`,
      icon: '⚡',
      rarity: 'rare',
      unlock: (c) => ({ at: at(solved(c).find((a) => a.difficulty !== 'easy' && a.activeSec != null && a.activeSec > 0 && a.activeSec <= (g.parMinutes.medium / 2) * 60)) }),
    },
    { id: 'flawless', name: 'Flawless', description: 'Score 0.95+ with no hints', icon: '💎', rarity: 'rare', unlock: (c) => ({ at: at(solved(c).find((a) => a.hints === 0 && (a.outcome ?? 0) >= 0.95)) }) },
    {
      id: 'comeback',
      name: 'Comeback',
      description: 'Solve a problem you once abandoned',
      icon: '🔁',
      rarity: 'common',
      unlock: (c) => {
        const abandoned = new Map<string, string>();
        for (const a of c.h.attempts) {
          if (a.status === 'abandoned') abandoned.set(a.slug, abandoned.get(a.slug) ?? a.finishedAt);
          else if (a.solved && abandoned.has(a.slug)) return { at: a.finishedAt };
        }
        return { at: null };
      },
    },
    { id: 'perfect-review', name: 'Perfect Review', description: 'Ace a review (0.9+)', icon: '📚', rarity: 'rare', unlock: (c) => ({ at: at(solved(c).find((a) => a.isReview && (a.outcome ?? 0) >= 0.9)) }) },
    { id: 'habit-breaker', name: 'Habit Breaker', description: 'Resolve a weakness', icon: '🔓', rarity: 'rare', unlock: (c) => nth(c.h.resolvedWeaknesses.map((w) => w.at), 1) },
    { id: 'probe-proof', name: 'Probe Proof', description: 'Handle 5 deliberate weakness probes cleanly', icon: '🛡️', rarity: 'rare', unlock: (c) => nth(c.h.handled.filter((x) => x.probed).map((x) => x.at), 5) },
    { id: 'driller', name: 'Driller', description: 'Finish 10 drills', icon: '🛠️', rarity: 'common', unlock: (c) => nth(c.h.drills.map((d) => d.at), 10) },
    {
      id: 'well-rounded',
      name: 'Well-Rounded',
      description: 'Solve problems in 5 different topics',
      icon: '🧭',
      rarity: 'common',
      unlock: (c) => {
        const seen = new Set<string>();
        const firsts: string[] = [];
        for (const a of solved(c)) if (!seen.has(a.topic)) seen.add(a.topic) && firsts.push(a.finishedAt);
        return nth(firsts, 5);
      },
    },
    {
      id: 'topic-master',
      name: 'Topic Master',
      description: `Get a topic to ${g.topicMasterRating}+ with 5 solves in it`,
      icon: '🏆',
      rarity: 'epic',
      unlock: (c) => {
        for (const r of c.h.topicRatings) {
          if (r.rating < g.topicMasterRating) continue;
          if (solved(c).filter((a) => a.topic === r.topic && a.finishedAt <= r.at).length >= 5) return { at: r.at };
        }
        return { at: null };
      },
    },
    {
      id: 'on-fire',
      name: 'On Fire',
      description: 'Keep a 7-day streak',
      icon: '🔥',
      rarity: 'rare',
      unlock: (c) => ({ at: c.streak.reachedOn[7] ?? null, progress: [Math.min(c.streak.longest, 7), 7] }),
    },
    {
      id: 'unstoppable',
      name: 'Unstoppable',
      description: 'Keep a 30-day streak',
      icon: '🚀',
      rarity: 'epic',
      unlock: (c) => ({ at: c.streak.reachedOn[30] ?? null, progress: [Math.min(c.streak.longest, 30), 30] }),
    },
    {
      id: 'questing',
      name: 'Questing',
      description: 'Finish all daily quests 7 days in a row',
      icon: '🗺️',
      rarity: 'epic',
      unlock: (c) => {
        let run = 0;
        let best = 0;
        let prev: string | null = null;
        for (const d of c.questDays) {
          const consecutive = prev !== null && toDateString(addDays(new Date(`${prev}T12:00:00`), 1)) === d.date;
          run = consecutive ? run + 1 : 1;
          prev = d.date;
          best = Math.max(best, run);
          if (run >= 7) return { at: d.at, progress: [7, 7] };
        }
        return { at: null, progress: [best, 7] };
      },
    },
    milestone('centurion', 'Centurion', '💯', 'epic', 100),

    // ---- regular practice
    { id: 'weekly-rhythm', name: 'Weekly Rhythm', description: 'Solve 3+ problems a week, 4 weeks in a row', icon: '📅', rarity: 'rare', unlock: (c) => weeklyRun(c, 3, 4) },
    { id: 'iron-weeks', name: 'Iron Weeks', description: 'Solve 3+ problems a week, 12 weeks in a row', icon: '🗓️', rarity: 'epic', unlock: (c) => weeklyRun(c, 3, 12) },
    {
      id: 'never-miss-twice',
      name: 'Never Miss Twice',
      description: 'Come straight back after missing a day, 5 times',
      icon: '🩹',
      rarity: 'common',
      unlock: (c) => {
        const d = activeDays(c);
        return nth(d.slice(1).filter((x, i) => daysBetween(d[i].date, x.date) === 2).map((x) => x.first), 5);
      },
    },
    {
      id: 'return-of-the-coder',
      name: 'Return of the Coder',
      description: 'Come back after 7+ days away and practise 3 days in a row',
      icon: '🌱',
      rarity: 'common',
      unlock: (c) => {
        const d = activeDays(c);
        for (let i = 1; i + 2 < d.length; i++) {
          if (daysBetween(d[i - 1].date, d[i].date) > 7 && daysBetween(d[i].date, d[i + 2].date) === 2) return { at: d[i + 2].first };
        }
        return { at: null };
      },
    },
    {
      id: 'no-ice-needed',
      name: 'No Ice Needed',
      description: 'Practise 14 days in a row without a streak freeze',
      icon: '☃️',
      rarity: 'rare',
      unlock: (c) => {
        let run = 0;
        let best = 0;
        let prev: string | null = null;
        for (const x of activeDays(c)) {
          run = prev && daysBetween(prev, x.date) === 1 ? run + 1 : 1;
          prev = x.date;
          best = Math.max(best, run);
          if (run >= 14) return { at: x.first, progress: [14, 14] };
        }
        return { at: null, progress: [best, 14] };
      },
    },
    daysLogged('days-logged-10', 'Ten Days In', '🧮', 'common', 10),
    daysLogged('days-logged-50', 'Fifty Days In', '📆', 'rare', 50),
    daysLogged('days-logged-100', 'Hundred Days In', '🏛️', 'epic', 100),
    {
      id: 'spaced-out',
      name: 'Spaced Out',
      description: 'Complete 10 reviews',
      icon: '🔄',
      rarity: 'common',
      unlock: (c) => nth(c.h.attempts.filter((a) => a.isReview && a.status === 'completed').map((a) => a.finishedAt), 10),
    },

    // ---- milestones between First Blood and Centurion
    milestone('warmed-up', 'Warmed Up', '🔟', 'common', 10),
    milestone('quarter-century', 'Quarter Century', '🎖️', 'rare', 25),
    milestone('half-century', 'Half Century', '🥈', 'rare', 50),

    // ---- the rest
    {
      id: 'bounce-back',
      name: 'Bounce Back',
      description: 'Solve the very next problem after an abandon',
      icon: '🪃',
      rarity: 'common',
      unlock: (c) => ({ at: at(c.h.attempts.find((a, i) => i > 0 && a.solved && c.h.attempts[i - 1].status === 'abandoned')) }),
    },
    {
      id: 'full-ladder',
      name: 'Full Ladder',
      description: 'Solve an easy, a medium and a hard in the same topic',
      icon: '🪜',
      rarity: 'rare',
      unlock: (c) => {
        const byTopic = new Map<string, Set<string>>();
        for (const a of solved(c)) {
          const s = byTopic.get(a.topic) ?? new Set<string>();
          byTopic.set(a.topic, s.add(a.difficulty));
          if (s.size === 3) return { at: a.finishedAt };
        }
        return { at: null };
      },
    },
    {
      id: 'hat-trick',
      name: 'Hat Trick',
      description: 'Solve 3 problems in one day',
      icon: '🎩',
      rarity: 'common',
      unlock: (c) => {
        const perDay = new Map<string, number>();
        for (const a of solved(c)) {
          const d = localDay(a.finishedAt);
          perDay.set(d, (perDay.get(d) ?? 0) + 1);
          if (perDay.get(d) === 3) return { at: a.finishedAt };
        }
        return { at: null };
      },
    },
    { id: 'no-safety-net', name: 'No Safety Net', description: 'Solve a hard with no hints', icon: '🧗', rarity: 'epic', unlock: (c) => ({ at: at(solved(c).find((a) => a.difficulty === 'hard' && a.hints === 0)) }) },
    {
      id: 'steady-hand',
      name: 'Steady Hand',
      description: 'Solve 10 problems in a row, each scoring 0.7+',
      icon: '🎚️',
      rarity: 'rare',
      unlock: (c) => firstRun(c.h.attempts, (a) => a.solved && (a.outcome ?? 0) >= 0.7, 10),
    },
    {
      id: 'under-par',
      name: 'Under Par',
      description: `Solve 10 problems within par time (${g.parMinutes.easy}/${g.parMinutes.medium}/${g.parMinutes.hard} min)`,
      icon: '⛳',
      rarity: 'rare',
      unlock: (c) => nth(solved(c).filter((a) => a.activeSec != null && a.activeSec > 0 && a.activeSec <= g.parMinutes[a.difficulty] * 60).map((a) => a.finishedAt), 10),
    },
    {
      id: 'night-owl',
      name: 'Night Owl',
      description: 'Solve 5 problems between 11 pm and 4 am',
      icon: '🦉',
      rarity: 'common',
      unlock: (c) => nth(solved(c).filter((a) => hourOf(a.finishedAt) >= 23 || hourOf(a.finishedAt) < 4).map((a) => a.finishedAt), 5),
    },
    {
      id: 'early-bird',
      name: 'Early Bird',
      description: 'Solve 5 problems between 4 am and 8 am',
      icon: '🐦',
      rarity: 'common',
      unlock: (c) => nth(solved(c).filter((a) => hourOf(a.finishedAt) >= 4 && hourOf(a.finishedAt) < 8).map((a) => a.finishedAt), 5),
    },
    {
      id: 'climber',
      name: 'Climber',
      description: 'Gain 100 overall rating within 7 days',
      icon: '📈',
      rarity: 'rare',
      unlock: (c) => {
        const pts = [...(c.h.overall[0] ? [{ at: c.h.overall[0].at, rating: c.h.initialRating }] : []), ...c.h.overall];
        let best = 0;
        for (let j = 1; j < pts.length; j++) {
          const from = Date.parse(pts[j].at) - 7 * 86_400_000;
          const low = Math.min(...pts.slice(0, j).filter((p) => Date.parse(p.at) >= from).map((p) => p.rating), pts[j].rating);
          best = Math.max(best, pts[j].rating - low);
          if (best >= 100) return { at: pts[j].at, progress: [100, 100] };
        }
        return { at: null, progress: [Math.round(best), 100] };
      },
    },
    ...levelBadges,
  ];
}
