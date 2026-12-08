import { forwardRef, useImperativeHandle, useState } from 'react';
import type { RunResult } from '../api';
import ResultsPanel from './ResultsPanel';

export interface CustomCase {
  name: string;
  input?: unknown[];
  ops?: unknown;
  args?: unknown;
  expected?: unknown;
}

/**
 * One case per line, arguments as JSON separated by commas — the same shape as tests.json:
 *   [2,7,11,15], 9            → twoSum(nums, target), output only
 *   [2,7,11,15], 9 => [0,1]   → also compared with the expected value (problem's compare mode)
 * Design problems: ["LRUCache","put","get"], [[2],[1,1],[1]]   (ops, args)
 * Blank lines and lines starting with // are ignored.
 */
export function parseCustomCases(text: string, design: boolean): CustomCase[] {
  const cases: CustomCase[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('//')) return;
    const arrow = line.indexOf('=>');
    const argsText = arrow < 0 ? line : line.slice(0, arrow);
    const where = `Line ${i + 1}`;
    let parts: unknown[];
    try {
      parts = JSON.parse(`[${argsText}]`);
    } catch {
      throw new Error(`${where}: arguments aren't valid JSON — write them like the sample, e.g. [1,2,3], 4`);
    }
    const c: CustomCase = { name: `custom ${cases.length + 1}` };
    if (design) {
      if (parts.length !== 2) throw new Error(`${where}: design problems take two arrays — operations, then arguments`);
      [c.ops, c.args] = parts;
    } else {
      c.input = parts;
    }
    if (arrow >= 0) {
      try {
        c.expected = JSON.parse(line.slice(arrow + 2));
      } catch {
        throw new Error(`${where}: the expected value after => isn't valid JSON`);
      }
    }
    cases.push(c);
  });
  if (!cases.length) throw new Error('Add at least one case');
  if (cases.length > 50) throw new Error('At most 50 custom cases per run');
  return cases;
}

const storageKey = (slug: string) => `prepcoach.custom.${slug}`;
const load = (slug: string) => {
  try {
    return localStorage.getItem(storageKey(slug));
  } catch {
    return null;
  }
};

/** The page's Run button (and Ctrl+Enter in the editor) runs the custom cases through this. */
export interface CustomTestsHandle {
  run: () => void;
}

const CustomTests = forwardRef<
  CustomTestsHandle,
  {
    slug: string;
    format: { design: boolean; sample: string } | null;
    result: RunResult | null;
    running: boolean;
    onRun: (cases: CustomCase[]) => void;
  }
>(function CustomTests({ slug, format, result, running, onRun }, ref) {
  const [text, setText] = useState(() => load(slug) ?? format?.sample ?? '');
  const [error, setError] = useState<string | null>(null);

  const change = (v: string) => {
    setText(v);
    try {
      localStorage.setItem(storageKey(slug), v);
    } catch {
      /* per-browser convenience only */
    }
  };

  const run = () => {
    if (!format) return;
    try {
      const cases = parseCustomCases(text, !!format?.design);
      setError(null);
      onRun(cases);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useImperativeHandle(ref, () => ({ run }));

  if (!format) return <div className="results-empty">Custom cases need the problem's tests.json — it hasn't been generated yet.</div>;

  return (
    <div className="custom">
      <div className="custom-input">
        <textarea
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              run();
            }
          }}
          spellCheck={false}
          rows={4}
          aria-label="Custom test cases, one per line"
          placeholder={format.sample}
        />
        <div className="custom-bar">
          <span className="muted small">
            One case per line: {format.design ? 'operations, arguments' : 'arguments as JSON, comma-separated'} · add{' '}
            <code>=&gt; expected</code> to check the answer · e.g. <code>{format.sample}</code>
          </span>
          <span className="spacer" />
          <button onClick={() => change(format.sample)} title="Replace with the first example case">
            Reset
          </button>
        </div>
        {error && <div className="custom-error">{error}</div>}
      </div>
      <ResultsPanel result={result} running={running} emptyText="Type your own inputs above and press Run custom." />
    </div>
  );
});

export default CustomTests;
