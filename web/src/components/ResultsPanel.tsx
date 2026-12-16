import { useEffect, useState } from 'react';
import { Check, ChevronRight, Lock, Timer, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import type { CaseResult, RunResult } from '../api';

const ICON: Record<CaseResult['status'], LucideIcon> = { pass: Check, fail: X, timeout: Timer, error: TriangleAlert, ran: ChevronRight };

const show = (v: unknown) => {
  const s = JSON.stringify(v);
  return s === undefined ? 'undefined' : s;
};

function CaseRow({ c, open, onToggle }: { c: CaseResult; open: boolean; onToggle: () => void }) {
  const Icon = ICON[c.status];
  return (
    <li className={`case ${c.status}`}>
      <button className="case-head" onClick={onToggle}>
        <span className="case-icon">
          <Icon size={14} strokeWidth={1.75} />
        </span>
        <span className="case-num">{c.index + 1}</span>
        <span className="case-name">
          {c.hidden && <Lock className="case-lock" size={12} strokeWidth={1.75} aria-label="hidden" />}
          {c.hidden ? 'Hidden test' : c.name}
        </span>
        {/* No run times: they would hint at the expected complexity. Only the verdicts that matter are shown. */}
        {(c.status === 'timeout' || c.status === 'error') && <span className="case-time">{c.status}</span>}
      </button>
      {open && c.hidden && (
        <div className="case-body">
          <p className="case-hidden">A hidden test: its input and expected output aren't shown, as in a real judge.</p>
          {c.error && <div><label>error</label><pre className="err">{c.error}</pre></div>}
        </div>
      )}
      {open && !c.hidden && (
        <div className="case-body">
          <div><label>input</label><pre>{show(c.input)}</pre></div>
          {c.status !== 'ran' && <div><label>expected</label><pre>{show(c.expected)}</pre></div>}
          {(c.status === 'fail' || c.status === 'ran') && <div><label>{c.status === 'ran' ? 'output' : 'actual'}</label><pre>{show(c.actual)}</pre></div>}
          {c.error && <div><label>{c.status === 'fail' ? 'note' : 'error'}</label><pre className="err">{c.error}</pre></div>}
        </div>
      )}
    </li>
  );
}

export default function ResultsPanel({
  result,
  running,
  emptyText,
}: {
  result: RunResult | null;
  running: boolean;
  emptyText?: string;
}) {
  const [open, setOpen] = useState<Set<number>>(new Set());

  // Auto-expand the first failing case of each new run, and every ungraded custom case (its output is the point).
  useEffect(() => {
    const ran = result?.cases.filter((c) => c.status === 'ran').map((c) => c.index) ?? [];
    setOpen(new Set([...(result?.firstFailure ? [result.firstFailure.index] : []), ...ran]));
  }, [result?.ranAt]);

  if (running && !result) return <div className="results-empty">Compiling and running…</div>;
  if (!result)
    return <div className="results-empty">{emptyText ?? <>No test run yet. Press <b>Run tests</b> (Ctrl+Enter).</>}</div>;

  const ranCount = result.cases.filter((c) => c.status === 'ran').length;
  const graded = result.total - ranCount;
  const allGradedPassed = result.passed === graded;

  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      n.has(i) ? n.delete(i) : n.add(i);
      return n;
    });

  return (
    <div className={`results ${running ? 'stale' : ''}`}>
      {!result.compiled ? (
        <>
          <div className="summary fail">{result.compileError ? 'Compile error' : 'Run failed'}</div>
          <pre className="err block">{result.compileError || result.stdout}</pre>
        </>
      ) : (
        <>
          <div className={`summary ${graded === 0 ? '' : allGradedPassed ? 'pass' : 'fail'}`}>
            {graded > 0 && <>{allGradedPassed ? 'All tests passed' : 'Tests failing'} · {result.passed}/{graded}</>}
            {ranCount > 0 && <>{graded > 0 ? ' · ' : ''}Ran {ranCount} case{ranCount === 1 ? '' : 's'} without an expected value</>}
            <span className="muted"> · {new Date(result.ranAt).toLocaleTimeString()}</span>
          </div>
          <ul className="cases">
            {result.cases.map((c) => (
              <CaseRow key={c.index} c={c} open={open.has(c.index)} onToggle={() => toggle(c.index)} />
            ))}
          </ul>
          {result.stdout.trim() && (
            <details className="stdout">
              <summary>stdout</summary>
              <pre>{result.stdout}</pre>
            </details>
          )}
        </>
      )}
    </div>
  );
}
