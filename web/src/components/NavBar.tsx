import type { ReactNode } from 'react';
import { Flame, ListChecks, Snowflake } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { gameApi } from '../api';
import { READ_ONLY } from '../readOnly';
import { useTutor } from '../tutor/TutorContext';
import { usePolling } from '../usePolling';
import { levelColor, levelIndex } from './LevelScale';
import ShareButton from './ShareButton';

/** Streak, quests and level at a glance; links to the Trophies page. */
function GameChip() {
  const { turns } = useTutor();
  const { data } = usePolling(gameApi.summary, 15000, [turns]);
  if (!data) return null;
  const idx = levelIndex(data.rating, data.levels);
  return (
    <NavLink
      to="/trophies"
      className="game-chip"
      title={`${data.streak}-day streak${data.activeToday ? '' : ' — solve or drill today to keep it'} · quests ${data.questsDone}/${data.questsTotal} · ${data.badges}/${data.badgesTotal} badges · ${Math.round(data.rating)} ${data.label}`}
    >
      <span className={`gc-streak ${data.activeToday ? 'lit' : ''}`}>
        <Flame size={14} strokeWidth={1.5} /> {data.streak}
      </span>
      {data.freezes > 0 && (
        <span className="gc-freeze">
          <Snowflake size={14} strokeWidth={1.5} />
          {data.freezes > 1 ? data.freezes : ''}
        </span>
      )}
      <span className="gc-sep" />
      <span className="gc-quests">
        <ListChecks size={14} strokeWidth={1.5} /> {data.questsDone}/{data.questsTotal}
      </span>
      <span className="gc-sep" />
      <span className="gc-level">
        <span className="lvl-dot" style={{ background: levelColor(idx, data.levels.length) }} />
        {data.label}
      </span>
    </NavLink>
  );
}

/** Top bar shared by every page: brand, page links, page-specific content, then the game chip (`game={false}` hides it). */
export default function NavBar({ children, game = true }: { children?: ReactNode; game?: boolean }) {
  return (
    <header className="topbar">
      <NavLink to={READ_ONLY ? '/dashboard' : '/'} className="brand">
        <svg className="brand-mark" viewBox="0 0 16 16" aria-hidden>
          <path d="M2 12.5 6 8.5l3 2.5 5-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        PrepCoach
      </NavLink>
      <nav className="nav">
        {!READ_ONLY && (
          <>
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/drill">Warm-up & Revise</NavLink>
          </>
        )}
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/history">History</NavLink>
        <NavLink to="/trophies">Trophies</NavLink>
      </nav>
      {READ_ONLY && <span className="pill view-only" title="A view-only link: nothing here can be changed">View only</span>}
      {children}
      {game && (
        <>
          <span className="spacer" />
          {!READ_ONLY && <ShareButton />}
          <GameChip />
        </>
      )}
    </header>
  );
}
