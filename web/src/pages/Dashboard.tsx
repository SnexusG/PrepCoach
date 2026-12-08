import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleDashed, Clock, X } from 'lucide-react';
import { Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dashApi, fmtDate, fmtDelta, fmtMins, WEAKNESS_AREA_LABELS, type Dashboard as DashData, type Difficulty, type RatingLevel, type TopicStat } from '../api';
import ForecastCard from '../components/ForecastCard';
import LevelScale, { levelColor, levelIndex, readyLevel } from '../components/LevelScale';
import NavBar from '../components/NavBar';
import TutorPanel from '../components/TutorPanel';
import { useTutor } from '../tutor/TutorContext';
import { usePolling } from '../usePolling';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];

// ---------------------------------------------------------------- KPI tiles

function Tile({ label, children, sub }: { label: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{children}</div>
      {sub && <div className="tile-sub">{sub}</div>}
    </div>
  );
}

function Meter({ value, total, label }: { value: number; total: number; label?: string }) {
  const pct = total ? (100 * value) / total : 0;
  return (
    <div className="meter" title={`${label ? label + ': ' : ''}${value} of ${total} solved (${Math.round(pct)}%)`}>
      <div className="meter-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Trend({ d, span }: { d: number; span: string }) {
  const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
  return (
    <span className={`trend ${cls}`}>
      {fmtDelta(d)} <span className="muted">in {span}</span>
    </span>
  );
}

// ---------------------------------------------------------------- rating over time (line on level bands)

type RatingPoint = { t: number; rating: number; start: boolean; delta: number | null };

/** Y range: the data with some air, always reaching into the next level above so the goal band is in view. */
function ratingDomain(points: RatingPoint[], levels: RatingLevel[]): [number, number] {
  const vals = points.map((p) => p.rating);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const next = levels.find((l) => l.min > hi);
  return [Math.floor((lo - 40) / 50) * 50, Math.ceil(((next ? Math.max(hi, next.min) : hi) + 40) / 50) * 50];
}

function RatingChart({ data }: { data: DashData }) {
  const { stats, initialRating, labels: levels } = data;
  const [series, setSeries] = useState<string>('Overall');
  const attempted = stats.topics.filter((t) => t.attempts > 0).map((t) => t.topic);

  const points = useMemo((): RatingPoint[] => {
    const topic = series === 'Overall' ? null : series;
    const rows = stats.ratingHistory.filter((h) => h.topic === topic);
    // Anchor the line at the starting rating so a single attempt still draws a segment.
    const first = rows[0];
    const start = first ? [{ t: new Date(first.recordedAt).getTime() - 1, rating: initialRating, start: true, delta: null }] : [];
    let prev = initialRating;
    return [
      ...start,
      ...rows.map((h) => {
        const rating = Math.round(h.rating * 10) / 10;
        const delta = Math.round((rating - prev) * 10) / 10;
        prev = rating;
        return { t: new Date(h.recordedAt).getTime(), rating, start: false, delta };
      }),
    ];
  }, [stats.ratingHistory, series, initialRating]);

  const [yMin, yMax] = points.length ? ratingDomain(points, levels) : [0, 0];
  // Each level is a horizontal band, clipped to the visible range.
  const bands = levels
    .map((l, i) => ({ ...l, i, y1: Math.max(l.min, yMin), y2: Math.min(levels[i + 1]?.min ?? Infinity, yMax) }))
    .filter((b) => b.y2 > b.y1);
  const color = (rating: number) => levelColor(levelIndex(rating, levels), levels.length);
  const ready = readyLevel(levels);

  return (
    <section className="card">
      <div className="card-head">
        <h2>{series === 'Overall' ? 'DSA rating' : series} over time</h2>
        <span className="spacer" />
        <select className="filter" value={series} onChange={(e) => setSeries(e.target.value)} aria-label="Series">
          <option>Overall</option>
          {attempted.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {points.length < 2 ? (
        <div className="empty">Your rating line starts after the first recorded attempt.</div>
      ) : (
        <div className="chart rating-chart">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              {bands.map((b) => (
                <ReferenceArea
                  key={b.label}
                  y1={b.y1}
                  y2={b.y2}
                  fill={levelColor(b.i, levels.length)}
                  fillOpacity={0.07}
                  stroke="none"
                  ifOverflow="hidden"
                  label={b.y2 - b.y1 >= 30 ? { value: b.label, position: 'insideTopRight', fill: 'var(--muted)', fontSize: 11 } : undefined}
                />
              ))}
              {ready && ready.min > yMin && ready.min < yMax && (
                <ReferenceLine y={ready.min} stroke="var(--accent)" strokeOpacity={0.7} strokeDasharray="2 4" />
              )}
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(t) => fmtDate(new Date(t).toISOString())}
                stroke="var(--grid)"
                tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--mono)' }}
                tickLine={false}
                minTickGap={40}
              />
              <YAxis
                domain={[yMin, yMax]}
                ticks={levels.map((l) => l.min).filter((m) => m > yMin && m < yMax)}
                interval={0}
                tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--mono)' }}
                tickLine={false}
                axisLine={false}
                width={44}
                allowDataOverflow
              />
              <Tooltip
                cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as RatingPoint;
                  return (
                    <div className="tip">
                      <div className="tip-value">
                        {p.rating}
                        {p.delta !== null && <span className={`tip-delta ${p.delta >= 0 ? 'up' : 'down'}`}> {fmtDelta(p.delta)}</span>}
                      </div>
                      <div>
                        <span className="lvl-dot" style={{ background: color(p.rating) }} /> {levels[levelIndex(p.rating, levels)]?.label}
                      </div>
                      <div className="muted">{p.start ? 'starting rating' : new Date(p.t).toLocaleString()}</div>
                    </div>
                  );
                }}
              />
              <Line
                type="linear"
                dataKey="rating"
                stroke="var(--text)"
                strokeWidth={2}
                dot={(props: { cx?: number; cy?: number; index?: number; payload?: RatingPoint }) => (
                  <circle key={props.index} cx={props.cx} cy={props.cy} r={4} fill={color(props.payload?.rating ?? initialRating)} stroke="var(--panel)" strokeWidth={2} />
                )}
                activeDot={(props: { cx?: number; cy?: number; payload?: RatingPoint }) => (
                  <circle cx={props.cx} cy={props.cy} r={6} fill={color(props.payload?.rating ?? initialRating)} stroke="var(--text)" strokeWidth={2} />
                )}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- topic ratings (diverging from the start)

function TopicBars({ topics, initial, levels }: { topics: TopicStat[]; initial: number; levels: RatingLevel[] }) {
  const attempted = topics.filter((t) => t.attempts > 0).sort((a, b) => a.rating - b.rating);
  const untouched = topics.filter((t) => t.attempts === 0);
  const span = Math.max(50, ...attempted.map((t) => Math.abs(t.rating - initial)));

  return (
    <section className="card">
      <div className="card-head">
        <h2>Topic ratings</h2>
        <span className="muted small">weakest first · change from the {initial} start · hatched: low confidence</span>
      </div>
      {attempted.length === 0 && <div className="empty">No topic attempted yet.</div>}
      <div className="dbars">
        {attempted.map((t) => {
          const d = t.rating - initial;
          const w = (50 * Math.abs(d)) / span;
          return (
            <div
              className="dbar-row"
              key={t.topic}
              title={`${t.topic}: ${t.rating} (${fmtDelta(d)} from start) · ${t.label} · ${t.attempts} attempt${t.attempts === 1 ? '' : 's'} · confidence ${Math.round(t.confidence * 100)}%`}
            >
              <span className="dbar-name">{t.topic}</span>
              <span className="dbar-track">
                <span className="dbar-axis" />
                <span
                  className={`dbar ${d >= 0 ? 'pos' : 'neg'} ${t.lowConfidence ? 'low' : ''}`}
                  style={d >= 0 ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }}
                />
              </span>
              <span className="dbar-value">
                <span className="lvl-dot" style={{ background: levelColor(levelIndex(t.rating, levels), levels.length) }} title={t.label} />{' '}
                {Math.round(t.rating)} <span className="muted">{fmtDelta(d)}</span>
              </span>
            </div>
          );
        })}
      </div>
      {untouched.length > 0 && (
        <details className="untouched">
          <summary>Not yet attempted ({untouched.length}), at {initial}</summary>
          <div className="muted small">{untouched.map((t) => t.topic).join(' · ')}</div>
        </details>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- completion

function Completion({ data }: { data: DashData }) {
  const { completion, topics, prefs } = data.stats;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Collection: {prefs.sheetName}</h2>
        <span className="muted small">
          {completion.solved}/{completion.total}
        </span>
      </div>
      <div className="meters diff">
        {DIFFS.map((d) => (
          <div className="meter-row" key={d}>
            <span className={`badge ${d}`}>{d}</span>
            <Meter value={completion.byDifficulty[d].solved} total={completion.byDifficulty[d].total} label={d} />
            <span className="meter-num">
              {completion.byDifficulty[d].solved}/{completion.byDifficulty[d].total}
            </span>
          </div>
        ))}
      </div>
      <div className="meters">
        {topics.map((t) => {
          const solved = DIFFS.reduce((s, d) => s + t.solved[d], 0);
          const total = DIFFS.reduce((s, d) => s + t.total[d], 0);
          if (!total) return null;
          return (
            <div className="meter-row" key={t.topic}>
              <span className="meter-name">{t.topic}</span>
              <Meter value={solved} total={total} label={t.topic} />
              <span className="meter-num">
                {solved}/{total}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- lists

function Weaknesses({ data }: { data: DashData }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>Weaknesses to watch</h2>
        <span className="muted small">
          {data.stats.weaknesses.active} active · {data.stats.weaknesses.improving} improving · {data.stats.weaknesses.resolved} resolved
        </span>
      </div>
      {data.weaknesses.length === 0 && <div className="empty">None logged yet. The tutor records the skill gaps behind your mistakes here.</div>}
      <ul className="wlist">
        {data.weaknesses.map((w) => (
          <li key={w.id}>
            <div>
              <span className={`wstatus ${w.status}`}>
                <i className={`status-dot ${w.status}`} />
                {w.status}
              </span>
              <span className="muted small">
                {' '}
                {w.area ? WEAKNESS_AREA_LABELS[w.area] ?? w.area : 'General'}
                {w.topic ? ` · ${w.topic}` : ''}
              </span>
            </div>
            <div>{w.description}</div>
            <div className="muted small">
              seen {w.timesObserved}× · last {fmtDate(w.lastSeen)}
              {w.status === 'improving' && ` · ${w.cleanDemonstrations} clean`}
              {w.drills[0] && ` · last drill ${w.drills[0].correct}/${w.drills[0].total} (${fmtDate(w.drills[0].at)})`}
              {w.lastProbedAt ? ` · probed ${fmtDate(w.lastProbedAt)}` : ' · not probed yet'}
            </div>
            {w.examples.length > 0 && (
              <ul className="wexamples small">
                {w.examples.slice(0, 2).map((e) => (
                  <li key={e.attemptId}>
                    <span className={e.kind === 'observed' ? 'muted' : 'st solved'}>{e.kind === 'observed' ? 'e.g.' : <Check size={12} strokeWidth={1.5} />}</span>
                    {e.probed && <span className="muted" title="Tested on purpose by the tutor"> (probed)</span>}{' '}
                    {e.note ?? e.summary ?? ''}{' '}
                    <Link to={`/history?attempt=${e.attemptId}`} className="muted">
                      ({e.slug})
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Reviews({ data }: { data: DashData }) {
  const t = useTutor();
  const busy = t.state === 'thinking' || t.state === 'starting' || !t.connected;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Reviews</h2>
        <span className="muted small">
          {data.stats.reviews.due} due · {data.stats.reviews.upcoming7d} in the next 7 days
        </span>
      </div>
      {data.reviews.length === 0 && (
        <div className="empty">Nothing to review. Problems you struggle with (failed tests, a pattern hint or more, heavy steering) come back here.</div>
      )}
      <ul className="rlist">
        {data.reviews.map((r) => (
          <li key={r.slug}>
            <span className={`rdue ${r.due ? 'due' : ''}`}>{r.due ? 'due' : fmtDate(r.dueDate + 'T12:00:00')}</span>
            <Link to={`/problem/${r.slug}`}>{r.title}</Link>
            <span className="muted small">
              {r.topic} · last {Math.round(r.lastOutcome * 100)}%{r.reason ? ` · struggled: ${r.reason}` : ''}
            </span>
            <button className="small-btn" onClick={() => t.send(`/next review ${r.slug}`)} disabled={busy} title="Start this review with the tutor, due or not">
              Review
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Recent({ data }: { data: DashData }) {
  return (
    <section className="card wide">
      <div className="card-head">
        <h2>Recent attempts</h2>
        <span className="spacer" />
        <Link to="/history" className="small">All history →</Link>
      </div>
      {data.recent.length === 0 ? (
        <div className="empty">No attempts yet.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Problem</th>
              <th>Topic</th>
              <th>Result</th>
              <th className="num">Score</th>
              <th className="num">Rating change</th>
              <th className="num">Hints</th>
              <th className="num">Time</th>
            </tr>
          </thead>
          <tbody>
            {data.recent.map((a) => (
              <tr key={a.id}>
                <td>{fmtDate(a.finishedAt ?? a.startedAt)}</td>
                <td>
                  <Link to={`/history?attempt=${a.id}`}>{a.title}</Link> <span className={`badge ${a.difficulty}`}>{a.difficulty}</span>
                  {a.isReview && <span className="pill review">review</span>}
                </td>
                <td className="muted">{a.topic}</td>
                <td>
                  <StatusText a={a} />
                </td>
                <td className="num">{a.outcomeScore == null ? '—' : `${Math.round(a.outcomeScore * 100)}%`}</td>
                <td className={`num ${a.ratingDelta == null ? '' : a.ratingDelta >= 0 ? 'up' : 'down'}`}>{fmtDelta(a.ratingDelta)}</td>
                <td className="num">{a.hintsUsed}</td>
                <td className="num" title={a.activeTimeSec == null ? 'Recorded before active-time tracking' : 'Active time'}>{fmtMins(a.activeTimeSec)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function StatusText({ a }: { a: { status: string; testsPassed: number | null; testsTotal: number | null } }) {
  if (a.status === 'in_progress') return <span className="st progress"><Clock size={14} strokeWidth={1.5} /> in progress</span>;
  if (a.status === 'abandoned') return <span className="st abandoned"><X size={14} strokeWidth={1.5} /> abandoned</span>;
  const all = a.testsTotal != null && a.testsPassed === a.testsTotal;
  return (
    <span className={`st ${all ? 'solved' : 'partial'}`}>
      {all ? <Check size={14} strokeWidth={1.5} /> : <CircleDashed size={14} strokeWidth={1.5} />} {all ? 'solved' : 'partial'} {a.testsTotal != null && <span className="muted">{a.testsPassed}/{a.testsTotal}</span>}
    </span>
  );
}

// ---------------------------------------------------------------- page

export default function Dashboard() {
  const { turns } = useTutor();
  const { data, error, refresh } = usePolling(dashApi.dashboard, 5000, [turns]);

  return (
    <div className="dash-page">
      <NavBar>
        {data?.session && <span className="muted small">session #{data.session.id} active</span>}
      </NavBar>
      <div className="dash-layout">
        <main className="dash">
          {error && <div className="banner error">Couldn’t load the dashboard: {error}</div>}
          {!data && !error && <div className="page-msg">Loading…</div>}
          {data && (
            <>
              <div className="kpis">
                <Tile
                  label="DSA rating"
                  sub={
                    <>
                      <Trend d={data.stats.overall.trend7d} span="7 days" /> <Trend d={data.stats.overall.trend30d} span="30 days" />
                      <LevelScale rating={data.stats.overall.rating} levels={data.labels} />
                    </>
                  }
                >
                  <span className="hero">{Math.round(data.stats.overall.rating * 10) / 10}</span>
                  <span className="hero-label" style={{ color: levelColor(levelIndex(data.stats.overall.rating, data.labels), data.labels.length) }}>
                    {data.stats.overall.label}
                  </span>
                </Tile>
                <Tile label="Solved" sub={`across ${data.stats.topics.filter((t) => t.attempts > 0).length} topics practised`}>
                  {data.stats.solved}
                </Tile>
                <Tile label="Reviews due" sub={`${data.stats.reviews.upcoming7d} more in the next 7 days`}>
                  {data.stats.reviews.due}
                </Tile>
                <Tile label="Active weaknesses" sub={`${data.stats.weaknesses.improving} improving · ${data.stats.weaknesses.resolved} resolved`}>
                  {data.stats.weaknesses.active}
                </Tile>
                <Tile label="Attempts" sub={`${data.stats.attempts.abandoned} abandoned · ${data.stats.attempts.inProgress} open`}>
                  {data.stats.attempts.completed}
                </Tile>
              </div>

              <ForecastCard data={data} onChanged={refresh} />

              <div className="grid2">
                <RatingChart data={data} />
                <TopicBars topics={data.stats.topics} initial={data.initialRating} levels={data.labels} />
              </div>
              {/* two independent columns, so a long weakness list doesn't leave holes beside the shorter cards */}
              <div className="grid2 columns">
                <div className="col">
                  <Weaknesses data={data} />
                  <section className="card tracks">
                  <div className="card-head">
                    <h2>Tracks</h2>
                  </div>
                  {data.tracks.map((t) => (
                    <div key={t.id} className={`track ${t.enabled ? '' : 'soon'}`}>
                      <b>{t.name}</b>
                      <span className="muted small">{t.enabled ? 'active' : 'coming soon'}</span>
                    </div>
                  ))}
                  </section>
                </div>
                <div className="col">
                  <Reviews data={data} />
                  <Completion data={data} />
                </div>
              </div>
              <Recent data={data} />
            </>
          )}
        </main>
        <aside className="dash-tutor">
          <TutorPanel />
        </aside>
      </div>
    </div>
  );
}
