import { Flame, Mic, RotateCcw, Zap } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { dashApi, fmtDate, fmtDay, fmtDelta, forecastHeadline, WEAKNESS_AREA_LABELS, type Dashboard } from '../api';
import { levelIndex, readyLevel } from '../components/LevelScale';
import NavBar from '../components/NavBar';
import ReadinessChart from '../components/ReadinessChart';
import TutorPanel from '../components/TutorPanel';
import { QuestList } from './Trophies';
import { useTutor } from '../tutor/TutorContext';
import { usePolling } from '../usePolling';

const ICON = { size: 16, strokeWidth: 1.5 } as const;

/** No attempt recorded yet: the page explains how practice works instead of showing empty numbers. */
const isNewUser = (d: Dashboard | null) => !!d && d.stats.attempts.completed + d.stats.attempts.abandoned + d.stats.attempts.inProgress === 0;

/** The one obvious next step: start a session, resume the open problem, or get the next one. */
function NextStep({ data }: { data: Dashboard | null }) {
  const t = useTutor();
  const navigate = useNavigate();
  const busy = t.state === 'thinking' || t.state === 'starting';
  const open = data?.recent.find((a) => a.status === 'in_progress') ?? null;
  const session = data?.session ?? null;

  const go = (cmd: string, voice: boolean) => {
    if (voice && t.recognitionSupported && !t.listening) t.startMic();
    t.send(cmd);
  };

  let title: string;
  let lead: string;
  let primary: { label: string; voice: boolean; run: () => void };
  let secondary: { label: string; run: () => void } | null;

  if (open) {
    title = 'Pick up where you left off';
    lead = `${open.title} · started ${fmtDate(open.startedAt)}`;
    primary = { label: `Resume ${open.title}`, voice: false, run: () => navigate(`/problem/${open.slug}`) };
    secondary = null;
  } else if (session) {
    title = 'Session in progress';
    lead = session.problems
      ? `${session.problems} problem${session.problems === 1 ? '' : 's'} so far this session. Ready for another?`
      : 'Your tutor is ready. Pick up with the next problem.';
    primary = { label: 'Next problem', voice: true, run: () => go('/next', true) };
    secondary = { label: 'Type instead', run: () => go('/next', false) };
  } else if (isNewUser(data)) {
    title = 'Start your first session';
    lead = 'Your tutor interviews you on a DSA problem: you talk through a plan, code it in Java and get scored like a big-tech interview.';
    primary = { label: 'Start session', voice: true, run: () => go('/prep-start', true) };
    secondary = { label: 'Type instead', run: () => go('/prep-start', false) };
  } else {
    title = 'Start a DSA session';
    lead = 'Your tutor checks your ratings, weaknesses and due reviews, then picks the problem you need next.';
    primary = { label: 'Start session', voice: true, run: () => go('/prep-start', true) };
    secondary = { label: 'Type instead', run: () => go('/prep-start', false) };
  }
  const disabled = busy || !t.connected;

  return (
    <section className="home-head">
      <div className="home-head-text">
        <p className="home-track">DSA · Java 17</p>
        <h1>{title}</h1>
        <p className="home-lead">{lead}</p>
        {!t.connected && <p className="home-status">Connecting to the tutor…</p>}
        {busy && <p className="home-status">The tutor is working. Follow along on the right.</p>}
      </div>
      <div className="home-cta">
        <button className="primary lg" onClick={primary.run} disabled={disabled}>
          {primary.voice && <Mic {...ICON} />}
          {primary.label}
        </button>
        {secondary && (
          <button className="quiet lg" onClick={secondary.run} disabled={disabled}>
            {secondary.label}
          </button>
        )}
      </div>
    </section>
  );
}

/** The bright element: rating, forecast and the line toward interview-ready. */
function Readiness({ data }: { data: Dashboard }) {
  const { overall, forecast: f } = data.stats;
  const levels = data.labels;
  const next = levels[levelIndex(overall.rating, levels) + 1];
  const t = f.target;
  const showGoal = t && !t.passed && f.status !== 'top';
  const fresh = isNewUser(data);

  return (
    <section className="card readiness">
      <div className="rd-head">
        <div className="rd-figure">
          <span className="rd-label">DSA rating</span>
          <span className="rd-value">{Math.round(overall.rating)}</span>
          <span className="rd-level">
            {fresh ? 'Starting rating' : overall.label}
            <span className="muted">
              {next ? ` · ${Math.ceil(next.min - overall.rating)} to ${next.label}` : ' · top level'}
              {overall.trend7d !== 0 && ` · ${fmtDelta(overall.trend7d)} in 7 days`}
            </span>
          </span>
        </div>
        <div className="rd-forecast">
          <p className="rd-headline">{forecastHeadline(f)}</p>
          <p className="muted small">
            {f.status === 'ok' && `About ${f.problemsNeeded} problems at ${f.perWeek} a week`}
            {f.status === 'ok' && showGoal && ' · '}
            {showGoal && (
              <span className={t.onTrack ? 'up' : t.onTrack === false ? 't-warn' : ''}>
                Goal {fmtDay(t.date)}: {t.onTrack ? 'on track' : t.requiredPerWeek != null ? `needs ${t.requiredPerWeek} a week` : 'no pace yet'}
              </span>
            )}
          </p>
          {!fresh && (
            <Link to="/dashboard" className="small">
              Forecast details →
            </Link>
          )}
        </div>
      </div>
      {fresh ? (
        <ol className="rd-steps">
          <li>
            <b>Plan out loud</b>
            <span>Explain your approach and its complexity before you code, as in a real interview.</span>
          </li>
          <li>
            <b>Code and test</b>
            <span>Write Java in the editor and run the tests. Hints are there, at a cost to your score.</span>
          </li>
          <li>
            <b>Get scored</b>
            <span>The tutor grades correctness, optimality, approach, code, communication and independence, then moves your rating.</span>
          </li>
        </ol>
      ) : (
        <ReadinessChart f={f} levels={levels} height={220} />
      )}
    </section>
  );
}

function Stat({ label, value, sub, action }: { label: string; value: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-row">
        <span className="stat-value">{value}</span>
        {action}
      </span>
      <span className="stat-sub">{sub}</span>
    </div>
  );
}

function Stats({ data }: { data: Dashboard }) {
  const t = useTutor();
  const navigate = useNavigate();
  const { solved, topics, reviews, weaknesses } = data.stats;
  const game = data.game;
  const open = data.recent.some((a) => a.status === 'in_progress');
  const disabled = t.state === 'thinking' || t.state === 'starting' || !t.connected;

  return (
    <div className="stats">
      <Stat label="Solved" value={solved} sub={solved ? `across ${topics.filter((x) => x.attempts > 0).length} topics` : 'none yet'} />
      <Stat
        label="Reviews due"
        value={reviews.due}
        sub={reviews.due + reviews.upcoming7d ? `${reviews.upcoming7d} more this week` : 'problems you struggle with come back'}
        action={
          reviews.due > 0 &&
          !open && (
            <button className="small-btn" onClick={() => t.send('/next review')} disabled={disabled} title="Review mode: the tutor serves your oldest due review">
              <RotateCcw size={14} strokeWidth={1.5} /> Review
            </button>
          )
        }
      />
      <Stat
        label="Weaknesses"
        value={weaknesses.active}
        sub={weaknesses.active + weaknesses.improving ? `${weaknesses.improving} improving` : 'logged by the tutor from your slips'}
        action={
          weaknesses.active + weaknesses.improving > 0 && (
            <button className="small-btn" onClick={() => navigate('/drill')} title="Short practice on your weaknesses">
              <Zap size={14} strokeWidth={1.5} /> Drill
            </button>
          )
        }
      />
      {game && (
        <Stat
          label="Streak"
          value={
            <>
              <Flame size={20} strokeWidth={1.5} className={`stat-flame ${game.activeToday ? 'lit' : ''}`} />
              {game.streak}
              <span className="stat-of"> day{game.streak === 1 ? '' : 's'}</span>
            </>
          }
          sub={game.activeToday ? `practised today · longest ${game.longestStreak}` : game.streak ? 'practise today to keep it' : 'solve one to start'}
        />
      )}
    </div>
  );
}

/** Weakest attempted topics on one scale, each bar against the interview-ready line. */
function WeakestTopics({ data }: { data: Dashboard }) {
  const ready = readyLevel(data.labels);
  const attempted = data.stats.topics.filter((t) => t.attempts > 0).sort((a, b) => a.rating - b.rating);
  const untouched = data.stats.topics.length - attempted.length;
  const shown = attempted.slice(0, 8);
  const mark = ready?.min ?? data.initialRating;
  const lo = Math.min(mark - 400, ...shown.map((t) => t.rating - 50));
  const hi = Math.max(mark + 200, ...shown.map((t) => t.rating + 50));
  const pct = (r: number) => `${(100 * (r - lo)) / (hi - lo)}%`;

  return (
    <section className="card flow">
      <div className="card-head">
        <h2>Weakest topics</h2>
        <span className="spacer" />
        {shown.length > 0 && (
          <Link to="/dashboard" className="small">
            All topics →
          </Link>
        )}
      </div>
      {shown.length === 0 ? (
        <div className="empty">Each topic gets its own rating once you practise it, so you see where you're weakest.</div>
      ) : (
        <ul className="rank">
          {shown.map((t) => (
            <li key={t.topic} title={`${t.topic}: ${Math.round(t.rating)} · ${t.label} · ${t.attempts} attempt${t.attempts === 1 ? '' : 's'}`}>
              <span className="rank-name">{t.topic}</span>
              <span className="rank-track">
                <span className={`rank-fill ${ready && t.rating >= ready.min ? 'ready' : ''} ${t.lowConfidence ? 'low' : ''}`} style={{ width: pct(t.rating) }} />
                {ready && <span className="rank-mark" style={{ left: pct(ready.min) }} />}
              </span>
              <span className="rank-value">{Math.round(t.rating)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="card-foot">
        {ready && (
          <>
            <i className="fc-key ready" /> {ready.label} at {ready.min}
          </>
        )}
        {untouched > 0 && ` · ${untouched} topics not attempted yet`}
      </p>
    </section>
  );
}

/** The skill gaps the tutor is watching, each with its latest slip. */
function Watchlist({ data }: { data: Dashboard }) {
  const shown = data.weaknesses.slice(0, 3);
  return (
    <section className="card">
      <div className="card-head">
        <h2>Weaknesses to watch</h2>
        <span className="spacer" />
        {shown.length > 0 && (
          <Link to="/dashboard" className="small">
            All →
          </Link>
        )}
      </div>
      {shown.length === 0 ? (
        <div className="empty">None logged yet. The tutor records the skill gaps behind your mistakes here.</div>
      ) : (
        <ul className="watch">
          {shown.map((w) => {
            const slip = w.examples.find((e) => e.kind === 'observed');
            return (
              <li key={w.id}>
                <span className="watch-meta">
                  <i className={`status-dot ${w.status}`} />
                  {w.area ? WEAKNESS_AREA_LABELS[w.area] ?? w.area : 'General'} · {w.status} · seen {w.timesObserved}×
                </span>
                <span className="watch-desc">{w.description}</span>
                {slip && (slip.note ?? slip.summary) && <span className="watch-slip">Last slip: {slip.note ?? slip.summary}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Quests({ data }: { data: Dashboard }) {
  const game = data.game;
  if (!game || game.quests.length === 0) return null;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Quests</h2>
        <span className="spacer" />
        <Link to="/trophies" className="small">
          {game.badges} of {game.badgesTotal} badges →
        </Link>
      </div>
      <div className="quest-cols">
        <div>
          <h3 className="sub-head">Today</h3>
          <QuestList quests={game.quests.slice(0, game.quests.length - game.weeklyCount)} compact />
        </div>
        <div>
          <h3 className="sub-head">This week</h3>
          <QuestList quests={game.quests.slice(game.quests.length - game.weeklyCount)} compact />
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { turns } = useTutor();
  const { data, error } = usePolling(dashApi.dashboard, 5000, [turns]);
  const last = data?.recent.find((a) => a.status !== 'in_progress');
  const soon = (data?.tracks ?? []).filter((tr) => !tr.enabled).map((tr) => tr.name);

  return (
    <div className="dash-page">
      <NavBar />
      <div className="dash-layout">
        <main className="dash home">
          {error && <div className="banner error">Couldn’t load your progress: {error}</div>}
          <NextStep data={data} />
          {data && (
            <>
              <Readiness data={data} />
              <Stats data={data} />
              <div className="grid2">
                <WeakestTopics data={data} />
                <Watchlist data={data} />
              </div>
              <Quests data={data} />
            </>
          )}

          <footer className="home-foot">
            {last && (
              <p>
                Last attempt: <Link to={`/history?attempt=${last.id}`}>{last.title}</Link>, {last.status === 'abandoned' ? 'abandoned' : 'completed'}{' '}
                {fmtDate(last.finishedAt ?? last.startedAt)}
              </p>
            )}
            <p>In a session you can just talk: “give me a hint”, “I’m done”, “skip this one”. The buttons under the chat do the same.</p>
            {soon.length > 0 && <p>Coming later: {soon.join(', ')}</p>}
          </footer>
        </main>
        <aside className="dash-tutor">
          <TutorPanel />
        </aside>
      </div>
    </div>
  );
}
