import {
  Award, Bandage, BookOpenCheck, Calendar, CalendarCheck, CalendarDays, CalendarRange, CircleCheck, Compass, Crosshair, Crown,
  Dumbbell, Flag, Flame, Gem, Landmark, Layers, Lock, LockOpen, Map, Medal, Moon, Mountain, MountainSnow, Repeat, Rocket,
  RotateCcw, ShieldCheck, Snowflake, Sprout, Sunrise, Target, Timer, TrendingUp, Trophy, Undo2, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

/** One line icon per badge id (the core's emoji stay for the CLI). Unknown ids fall back to a plain award. */
const ICONS: Record<string, LucideIcon> = {
  'level-developing': Sprout,
  'level-interview-ready': Target,
  'level-strong': Dumbbell,
  'level-expert': Crown,
  'first-blood': Flag,
  hardened: Mountain,
  'clean-sheet': CircleCheck,
  speedrunner: Zap,
  flawless: Gem,
  comeback: RotateCcw,
  'perfect-review': BookOpenCheck,
  'habit-breaker': LockOpen,
  'probe-proof': ShieldCheck,
  driller: Wrench,
  'well-rounded': Compass,
  'topic-master': Trophy,
  'on-fire': Flame,
  unstoppable: Rocket,
  questing: Map,
  centurion: Medal,
  'weekly-rhythm': CalendarCheck,
  'iron-weeks': CalendarRange,
  'never-miss-twice': Bandage,
  'return-of-the-coder': Sprout,
  'no-ice-needed': Snowflake,
  'days-logged-10': CalendarDays,
  'days-logged-50': Calendar,
  'days-logged-100': Landmark,
  'spaced-out': Repeat,
  'warmed-up': Award,
  'quarter-century': Medal,
  'half-century': Award,
  'bounce-back': Undo2,
  'full-ladder': TrendingUp,
  'hat-trick': Layers,
  'no-safety-net': MountainSnow,
  'steady-hand': Crosshair,
  'under-par': Timer,
  'night-owl': Moon,
  'early-bird': Sunrise,
  climber: TrendingUp,
};

export default function BadgeIcon({ id, locked = false, size = 24 }: { id: string; locked?: boolean; size?: number }) {
  const Icon = locked ? Lock : ICONS[id] ?? Award;
  return <Icon size={size} strokeWidth={1.5} aria-hidden />;
}
