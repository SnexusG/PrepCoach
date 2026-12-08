import { useId, useMemo } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Forecast, RatingLevel } from '../api';
import { readyLevel } from './LevelScale';

const dayMs = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const shortDay = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

interface Point {
  t: number;
  rating?: number;
  projected?: number;
}

/**
 * Overall rating so far (solid, with a soft fill), the projection to the next level (dashed), the interview-ready
 * line (the signature rule every rating view shares), the next level if it differs, and the goal date.
 */
export default function ReadinessChart({ f, levels, height = 220 }: { f: Forecast; levels: RatingLevel[]; height?: number }) {
  const fillId = useId().replace(/:/g, '');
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
  const ready = readyLevel(levels);
  const target = f.target ? dayMs(f.target.date) : null;
  const maxT = Math.max(points[points.length - 1].t, target ?? 0);
  const values = points.map((p) => p.rating ?? p.projected!);
  const lo = Math.floor((Math.min(...values) - 30) / 50) * 50;
  const hi = Math.ceil((Math.max(...values, f.goal?.rating ?? 0, ready?.min ?? 0) + 30) / 50) * 50;
  const last = [...points].reverse().find((p) => p.rating != null)!;
  const goalIsReady = f.goal && ready && f.goal.rating === ready.min;

  return (
    <div className="chart readiness-chart">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={points} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={['dataMin', maxT]}
            tickFormatter={shortDay}
            stroke="var(--grid)"
            tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--mono)' }}
            tickLine={false}
            minTickGap={48}
          />
          <YAxis
            domain={[lo, hi]}
            tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--mono)' }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          {ready && (
            <ReferenceLine
              y={ready.min}
              stroke="var(--accent)"
              strokeOpacity={0.7}
              strokeDasharray="2 4"
              label={{ value: `${ready.label} · ${ready.min}`, fill: 'var(--accent)', fontSize: 11, position: 'insideTopLeft' }}
            />
          )}
          {f.goal && !goalIsReady && (
            <ReferenceLine
              y={f.goal.rating}
              stroke="var(--border-strong)"
              label={{ value: `${f.goal.label} · ${f.goal.rating}`, fill: 'var(--muted)', fontSize: 11, position: 'insideTopLeft' }}
            />
          )}
          {target != null && (
            <ReferenceLine
              x={target}
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
              label={{ value: `goal ${shortDay(target)}`, fill: 'var(--muted)', fontSize: 11, position: 'insideTopRight' }}
            />
          )}
          <Tooltip
            cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }}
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
          <Area dataKey="rating" stroke="none" fill={`url(#${fillId})`} connectNulls={false} isAnimationActive={false} activeDot={false} />
          <Line dataKey="rating" stroke="var(--accent)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: 'var(--accent)', stroke: 'var(--panel)', strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
          <Line
            dataKey="projected"
            stroke="var(--accent)"
            strokeOpacity={0.55}
            strokeWidth={2}
            strokeDasharray="5 5"
            dot={false}
            activeDot={{ r: 4, fill: 'var(--panel)', stroke: 'var(--accent)', strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
          <ReferenceDot x={last.t} y={last.rating} r={4} fill="var(--accent)" stroke="var(--panel)" strokeWidth={2} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="fc-legend">
        <span><i className="fc-key" /> rating</span>
        {f.status === 'ok' && <span><i className="fc-key dashed" /> projected at your recent pace</span>}
        {ready && <span><i className="fc-key ready" /> {ready.label}</span>}
        {f.target && <span><i className="fc-key rule" /> goal date</span>}
      </div>
    </div>
  );
}
