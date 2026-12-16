import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import type { RunResult } from '../api';
import ResultsPanel from './ResultsPanel';

export interface CustomCase {
  name: string;
  input?: unknown[];
  ops?: unknown;
  args?: unknown;
  expected?: unknown;
}

const lines = (text: string) => text.split(/\r?\n/);
const skipped = (line: string) => !line || line.startsWith('//');

/**
 * Inputs: one case per line, arguments as JSON separated by commas — the same shape as tests.json:
 *   [2,7,11,15], 9            → twoSum(nums, target)
 * Design problems: ["LRUCache","put","get"], [[2],[1,1],[1]]   (ops, args)
 * Expected: the same line number in the expected box holds that case's answer as JSON; a blank line means output only.
 * Blank lines and lines starting with // are ignored.
 */
export function parseCustomCases(inputText: string, expectedText: string, design: boolean): CustomCase[] {
  const cases: CustomCase[] = [];
  const expected = lines(expectedText);
  lines(inputText).forEach((raw, i) => {
    const line = raw.trim();
    const exp = (expected[i] ?? '').trim();
    const where = `Line ${i + 1}`;
    if (skipped(line)) {
      if (exp && !exp.startsWith('//')) throw new Error(`${where}: there's an expected answer but no input on that line`);
      return;
    }
    let parts: unknown[];
    try {
      parts = JSON.parse(`[${line}]`);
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
    if (!skipped(exp)) {
      try {
        c.expected = JSON.parse(exp);
      } catch {
        throw new Error(`${where}: the expected answer isn't valid JSON`);
      }
    }
    cases.push(c);
  });
  if (!cases.length) throw new Error('Add at least one case');
  if (cases.length > 50) throw new Error('At most 50 custom cases per run');
  return cases;
}

const storageKey = (slug: string) => `prepcoach.custom.${slug}`;
const expectedKey = (slug: string) => `prepcoach.custom.${slug}.expected`;
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const save = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* per-browser convenience only */
  }
};

/** Saved cases from before the expected box kept `input => expected` on one line: split them into the two boxes. */
function loadSaved(slug: string): { input: string; expected: string } | null {
  const input = read(storageKey(slug));
  if (input === null) return null;
  const expected = read(expectedKey(slug));
  if (expected !== null || !input.includes('=>')) return { input, expected: expected ?? '' };
  const split = lines(input).map((l) => {
    const arrow = l.indexOf('=>');
    return arrow < 0 ? [l, ''] : [l.slice(0, arrow).trimEnd(), l.slice(arrow + 2).trim()];
  });
  return { input: split.map((s) => s[0]).join('\n'), expected: split.map((s) => s[1]).join('\n') };
}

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
  const [saved] = useState(() => loadSaved(slug));
  const [text, setText] = useState(() => saved?.input ?? format?.sample ?? '');
  const [expected, setExpected] = useState(() => saved?.expected ?? '');
  const [error, setError] = useState<string | null>(null);
  const inputBox = useRef<HTMLTextAreaElement>(null);
  const expectedBox = useRef<HTMLTextAreaElement>(null);

  const changeInput = (v: string) => {
    setText(v);
    save(storageKey(slug), v);
  };
  const changeExpected = (v: string) => {
    setExpected(v);
    save(expectedKey(slug), v);
  };

  const run = () => {
    if (!format) return;
    try {
      const cases = parseCustomCases(text, expected, !!format?.design);
      setError(null);
      onRun(cases);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useImperativeHandle(ref, () => ({ run }));

  if (!format) return <div className="results-empty">Custom cases need the problem's tests.json — it hasn't been generated yet.</div>;

  // The two boxes are read line by line, so they scroll together.
  const syncScroll = (from: HTMLTextAreaElement, to: HTMLTextAreaElement | null) => {
    if (to && to.scrollTop !== from.scrollTop) to.scrollTop = from.scrollTop;
  };
  const box = (value: string, onChange: (v: string) => void, label: string, own: typeof inputBox, other: typeof inputBox, placeholder: string) => (
    <textarea
      ref={own}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onScroll={(e) => syncScroll(e.currentTarget, other.current)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          run();
        }
      }}
      spellCheck={false}
      wrap="off"
      rows={4}
      aria-label={label}
      placeholder={placeholder}
    />
  );

  return (
    <div className="custom">
      <div className="custom-input">
        <div className="custom-boxes">
          <label className="custom-box">
            <span className="custom-label">Input</span>
            {box(text, changeInput, 'Custom inputs, one case per line', inputBox, expectedBox, format.sample)}
          </label>
          <label className="custom-box">
            <span className="custom-label">
              Expected <span className="muted">(optional)</span>
            </span>
            {box(expected, changeExpected, 'Expected answers, one per input line', expectedBox, inputBox, 'answer for line 1')}
          </label>
        </div>
        <div className="custom-bar">
          <span className="muted small">
            One case per line: {format.design ? 'operations, arguments' : 'arguments as JSON, comma-separated'}, e.g.{' '}
            <code>{format.sample}</code> · an expected answer on the same line number is checked; leave it blank to see
            the output only
          </span>
          <span className="spacer" />
          <button
            onClick={() => {
              changeInput(format.sample);
              changeExpected('');
            }}
            title="Replace with the first example case"
          >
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
