import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dashApi, fmtDay, forecastHeadline, type Dashboard, type Difficulty, type RatingLevel } from '../api';
import { levelColor, levelIndex } from './LevelScale';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];
const dayMs = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

interface Point {
  t: number;
  rating?: number;
  projected?: number;
}

/** Overall rating so far (solid) and the projection to the goal level (dashed, same series), with the goal level and date as rules. */
function ProgressChart({ f, levels }: { f: Dashboard['stats']['forecast']; levels: RatingLevel[] }) {
  const points = useMemo<Point[]>(() => {
    const actual: Point[] = f.history.map((h) => ({ t: dayMs(h.date), rating: h.rating }));
    if (!actual.length) return [];
    const now = dayMs(todayIso());
    if (actual[actual.length - 1].t < now) actual.push({ t: now, rating: f.rating });
    if (f.status !== 'ok' || !f.date || !f.goal) return actual;
    actual[actual.length - 1].projected = actual[actual.length - 1].rating;
    return [...actual, { t: dayMs(f.date), projected: f.goal.rating }];
  }, [f]);

  if (points.length < 2) return <div className="empty">The readiness line starts after your first recorded problem.</div>;
  const target = f.target ? dayMs(f.target.date) : null;
  const maxT = Math.max(points[points.length - 1].t, target ?? 0);
  const values = points.map((p) => p.rating ?? p.projected!);
  const lo = Math.floor((Math.min(...values) - 30) / 50) * 50;
  const hi = Math.ceil((Math.max(...values, f.goal?.rating ?? 0) + 30) / 50) * 50;
  const goalColor = f.goal ? levelColor(levelIndex(f.goal.rating, levels), levels.length) : 'var(--axis)';

  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={['dataMin', maxT]}
            tickFormatter={(t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            stroke="var(--axis)"
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            tickLine={false}
            minTickGap={48}
          />
          <YAxis domain={[lo, hi]} stroke="var(--axis)" tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={false} width={44} />
          {f.goal && (
            <ReferenceLine
              y={f.goal.rating}
              stroke={goalColor}
              strokeWidth={2}
              label={{ value: `${f.goal.label} ${f.goal.rating}`, fill: 'var(--muted)', fontSize: 11, position: 'insideTopLeft' }}
            />
          )}
          {target != null && (
            <ReferenceLine
              x={target}
              stroke="var(--axis)"
              strokeDasharray="4 4"
              label={{ value: 'goal date', fill: 'var(--muted)', fontSize: 11, position: 'insideTopRight' }}
            />
          )}
          <Tooltip
            cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Point;
              const date = new Date(p.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
              const isEnd = p.rating == null;
              return (
                <div className="tip">
                  <div className="tip-value">{Math.round(isEnd ? p.projected! : p.rating!)}</div>
                  <div className="muted">{isEnd ? `projected ${f.goal?.label} · ${date}` : date}</div>
                </div>
              );
            }}
          />
          <Line
            dataKey="rating"
            stroke="var(--text)"
            strokeWidth={2}
            dot={{ r: 4, fill: 'var(--text)', stroke: 'var(--panel)', strokeWidth: 2 }}
            activeDot={{ r: 5 }}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="projected"
            stroke="var(--text)"
            strokeWidth={2}
            strokeDasharray="6 5"
            dot={false}
            activeDot={{ r: 5 }}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <div className="fc-legend muted small">
        <span><i className="fc-key solid" /> overall rating</span>
        {f.status === 'ok' && <span><i className="fc-key dashed" /> projected at your recent pace and gain</span>}
        {f.target && <span><i className="fc-key rule" /> goal date</span>}
      </div>
    </div>
  );
}

function TargetEditor({ f, onSaved }: { f: Dashboard['stats']['forecast']; onSaved: () => void }) {
  const [value, setValue] = useState(f.target?.date ?? '');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setValue(f.target?.date ?? ''), [f.target?.date]);

  const save = (date: string | null) => {
    setError(null);
    dashApi.setTargetDate(date).then(onSaved, (e) => setError((e as Error).message));
  };
  const t = f.target;

  return (
    <div className="fc-target">
      <label className="small">
        Goal date{' '}
        <input type="date" className="filter" value={value} min={todayIso()} onChange={(e) => setValue(e.target.value)} />
      </label>
      <button className="small-btn" disabled={!value || value === t?.date} onClick={() => save(value)}>
        Set goal
      </button>
      {t && (
        <button className="small-btn" onClick={() => save(null)}>
          Clear
        </button>
      )}
      {error && <span className="t-warn small">{error}</span>}
      {t && (
        <div className="fc-target-status small">
          {t.passed ? (
            <span className="t-warn">Your goal date ({fmtDay(t.date)}) has passed. Set a new one?</span>
          ) : f.status === 'top' ? (
            <span className="st solved">✓ At the top level</span>
          ) : (
            <>
              To reach <b>{f.goal?.label}</b> by <b>{fmtDay(t.date)}</b>
              {t.requiredPerWeek != null ? (
                <>
                  {' '}
                  you need about <b>{t.requiredPerWeek}</b> problems a week — you're at <b>{f.perWeek}</b>.{' '}
                  {t.onTrack ? <span className="st solved">✓ on track</span> : <span className="st partial">◑ behind</span>}
                </>
              ) : (
                <>: no projection yet (it needs a recent pace and rating gain).</>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function ForecastCard({ data, onChanged }: { data: Dashboard; onChanged: () => void }) {
  const f = data.stats.forecast;
  const times = data.stats.activeTime;
  return (
    <section className="card forecast">
      <div className="card-head">
        <h2>Readiness forecast</h2>
        <span className="muted small">rating gained per problem and problems a week, over the last {Math.round(f.spanDays)} days</span>
      </div>
      <div className="fc-grid">
        <div className="fc-main">
          <div className="fc-headline">{forecastHeadline(f)}</div>
          {f.status === 'ok' && (
            <div className="muted small">
              Likely between {fmtDay(f.early)} and {f.late ? fmtDay(f.late) : 'an open-ended date (only one problem in the window)'} ·{' '}
              {f.perWeek} problems a week
            </div>
          )}
          <div className="fc-facts">
            <div>
              <label>To go</label>
              <b>{f.goal ? Math.ceil(f.toGo) : '—'}</b>
              <span className="muted small">
                {' '}
                {f.goal ? `points to ${f.goal.label}` : ''}
                {f.problemsNeeded != null ? ` · ~${f.problemsNeeded} problems` : ''}
              </span>
            </div>
            <div>
              <label>Per problem</label>
              <b>{f.gainPerProblem != null ? `${f.gainPerProblem >= 0 ? '+' : ''}${f.gainPerProblem}` : '—'}</b>
              <span className="muted small"> overall rating, lately</span>
            </div>
            <div>
              <label>At 1 a day</label>
              <b>{fmtDay(f.atOnePerDay)}</b>
            </div>
            <div>
              <label>Avg active time</label>
              {DIFFS.some((d) => times[d].avgMinutes != null) ? (
                <span>
                  {DIFFS.filter((d) => times[d].avgMinutes != null)
                    .map((d) => `${d} ${times[d].avgMinutes} min`)
                    .join(' · ')}
                </span>
              ) : (
                <span className="muted small">tracked from your next problem</span>
              )}
            </div>
          </div>
          <TargetEditor f={f} onSaved={onChanged} />
        </div>
        <ProgressChart f={f} levels={data.labels} />
      </div>
    </section>
  );
}
