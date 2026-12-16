import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { dashApi, fmtDay, forecastHeadline, type Dashboard, type Difficulty } from '../api';
import { READ_ONLY } from '../readOnly';
import ReadinessChart, { todayIso } from './ReadinessChart';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];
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
            <span className="st solved"><Check size={14} strokeWidth={1.5} /> At the top level</span>
          ) : (
            <>
              To reach <b>{f.goal?.label}</b> by <b>{fmtDay(t.date)}</b>
              {t.requiredPerWeek != null ? (
                <>
                  {' '}
                  you need about <b>{t.requiredPerWeek}</b> problems a week. You're at <b>{f.perWeek}</b>.{' '}
                  {t.onTrack ? <span className="st solved"><Check size={14} strokeWidth={1.5} /> on track</span> : <span className="st partial">behind</span>}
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
          {!READ_ONLY && <TargetEditor f={f} onSaved={onChanged} />}
        </div>
        <ReadinessChart f={f} levels={data.labels} height={220} />
      </div>
    </section>
  );
}
