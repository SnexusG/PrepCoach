import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { paths } from './config';

const run = promisify(execFile);

/** `ran` = a custom case with no expected value: executed, not graded. `invalid` = the input breaks the problem's
 * constraints (only with `validate`). */
export type CaseStatus = 'pass' | 'fail' | 'timeout' | 'error' | 'ran' | 'invalid';

export interface CaseResult {
  index: number;
  name: string;
  status: CaseStatus;
  timeMs: number;
  input: unknown;
  expected: unknown;
  actual?: unknown;
  error?: string;
  /** A hidden case: only its verdict is shown (no name, input, expected or output). */
  hidden?: boolean;
}

export interface RunResult {
  ranAt: string;
  compiled: boolean;
  compileError?: string;
  passed: number;
  total: number;
  allPassed: boolean;
  cases: CaseResult[];
  firstFailure: CaseResult | null;
  /** Sum of per-case solution runtime (ms). */
  runtimeMs: number;
  /** Wall time including compilation (ms). */
  wallMs: number;
  /** Anything the solution printed (truncated). */
  stdout: string;
  usedReference: boolean;
}

export interface RunOptions {
  /** Run this file instead of the problem's class under test (Solution.java, or the design class): a private reference or mutant. */
  solutionFile?: string;
  timeoutMs?: number;
  harnessDir?: string;
  /** Run these cases instead of the ones in tests.json (same spec: method, compare mode, design flag). */
  cases?: unknown[];
  /** Check every input with the problem's Validator.java first (a failing one gets status `invalid`). */
  validate?: boolean;
}

/** Heap limit for the solution's JVM: the memory limit of a test run. */
export const HEAP_MB = 256;

const MAX_STDOUT = 4000;

let jdk: Promise<number> | null = null;
/** The JDK's feature version (17, 21…), read once from `java -version`; 0 if unknown. */
function jdkVersion(): Promise<number> {
  return (jdk ??= run(javaBin('java'), ['-version']).then(
    ({ stdout, stderr }) => Number(/version "(?:1\.)?(\d+)/.exec(stdout + stderr)?.[1] ?? 0),
    () => 0,
  ));
}

/** The harness's sandbox (a Security Manager) must be allowed on the command line on Java 18–23; 17 allows it. */
const sandboxFlags = (v: number) => (v >= 18 && v <= 23 ? ['-Djava.security.manager=allow'] : []);

/** What Java prints when the harness installs its sandbox: not the solution's output. */
const SANDBOX_WARNING =
  /^WARNING: (A terminally deprecated method in java\.lang\.System|System::setSecurityManager|Please consider reporting this to the maintainers of PrepRunner).*\r?\n/gm;

/** A hidden case shows only its verdict, like a judge: no name, input, expected or output. Errors keep their message. */
function redact(c: CaseResult): CaseResult {
  const keepError = (c.status === 'timeout' || c.status === 'error') && c.error;
  return { index: c.index, name: 'hidden case', status: c.status, timeMs: c.timeMs, input: null, expected: null, hidden: true, ...(keepError ? { error: c.error } : {}) };
}

function javaBin(name: 'java' | 'javac'): string {
  const home = process.env.JAVA_HOME;
  if (home) {
    const p = path.join(home, 'bin', process.platform === 'win32' ? `${name}.exe` : name);
    if (fs.existsSync(p)) return p;
  }
  return name;
}

export async function checkJava(): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const { stdout, stderr } = await run(javaBin('javac'), ['-version']);
    return { ok: true, version: (stdout || stderr).trim() };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

function emptyResult(start: number, usedReference: boolean, compileError: string): RunResult {
  return {
    ranAt: new Date().toISOString(),
    compiled: false,
    compileError,
    passed: 0,
    total: 0,
    allPassed: false,
    cases: [],
    firstFailure: null,
    runtimeMs: 0,
    wallMs: Date.now() - start,
    stdout: '',
    usedReference,
  };
}

/** Compile Solution.java (+ any other .java in the problem dir) with the harness and run tests.json. */
export async function runJavaTests(problemDir: string, opts: RunOptions = {}): Promise<RunResult> {
  const start = Date.now();
  const timeoutMs = opts.timeoutMs ?? 2000;
  const harnessDir = opts.harnessDir ?? paths.harness;
  const testsFile = path.join(problemDir, 'tests.json');
  const usedReference = !!opts.solutionFile;
  if (!fs.existsSync(testsFile)) return emptyResult(start, usedReference, `No tests.json in ${problemDir}`);

  const spec = JSON.parse(fs.readFileSync(testsFile, 'utf8')) as { cases: unknown[]; design?: boolean; className?: string };
  const tests = opts.cases ? { ...spec, cases: opts.cases } : spec;
  const mainFile = `${mainClass(spec)}.java`;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'prepcoach-'));
  const buildDir = path.join(work, 'build');
  const srcDir = path.join(work, 'src');
  fs.mkdirSync(buildDir);
  fs.mkdirSync(srcDir);

  try {
    // Sources: harness + problem dir (the class under test swapped for the reference when given).
    const sources = fs
      .readdirSync(harnessDir)
      .filter((f) => f.endsWith('.java'))
      .map((f) => path.join(harnessDir, f));
    for (const f of fs.readdirSync(problemDir).filter((f) => f.endsWith('.java'))) {
      // the user's code is Solution.java (design problems may put their class there) or <Class>.java
      if (usedReference && (f === mainFile || f === 'Solution.java')) continue;
      sources.push(path.join(problemDir, f));
    }
    if (opts.solutionFile) {
      const ref = path.join(srcDir, mainFile);
      fs.copyFileSync(opts.solutionFile, ref);
      sources.push(ref);
    }

    // -J-Xmx caps javac's heap so it still starts when the machine is short on memory
    const compile = () =>
      run(javaBin('javac'), ['-J-Xmx512m', '-encoding', 'UTF-8', '-nowarn', '-Xlint:none', '-d', buildDir, ...sources], {
        maxBuffer: 4 * 1024 * 1024,
      });
    try {
      // a javac that dies silently (no output) is usually transient memory pressure: retry once
      await compile().catch((e: any) => (e.stderr || e.stdout ? Promise.reject(e) : compile()));
    } catch (e: any) {
      // JVM start-up failures (e.g. low memory) print to stdout, leaving stderr empty
      const raw = String(
        e.stderr ||
          e.stdout ||
          // 0xC0000142 (DLL init failed): Windows won't start console programs from a server whose console is gone
          (e.code === 3221225794
            ? 'javac could not start (Windows error 0xC0000142): the PrepCoach server lost its console. Restart `npm run dev`.'
            : '') ||
          `javac exited with code ${e.code ?? '?'}${e.signal ? ` (signal ${e.signal})` : ''} and printed nothing - the machine is probably low on memory. Close some apps and run again.`,
      );
      const cleaned = raw
        .split(/\r?\n/)
        .filter((l) => !/^Note: /.test(l))
        .map((l) => l.replaceAll(problemDir + path.sep, '').replaceAll(srcDir + path.sep, '(reference) '))
        .join('\n')
        .trim();
      return emptyResult(start, usedReference, cleaned);
    }

    const runTests = opts.cases ? path.join(work, 'tests.json') : testsFile;
    if (opts.cases) fs.writeFileSync(runTests, JSON.stringify(tests));
    const resultsFile = path.join(work, 'results.json');
    const caseLimits = (tests.cases as { timeoutMs?: unknown }[]).map((c) => (typeof c.timeoutMs === 'number' ? c.timeoutMs : timeoutMs));
    // a case's CPU-time limit is backed by a wall-clock cap of 3x + 1 s (code that blocks instead of computing)
    const processTimeout = caseLimits.reduce((s, t) => s + 3 * t + 1500, 0) + 15000;
    const jvm = [`-Xmx${HEAP_MB}m`, '-XX:+UseSerialGC', ...sandboxFlags(await jdkVersion()), '-Dfile.encoding=UTF-8'];
    let stdout = '';
    try {
      const args = [...jvm, '-cp', buildDir, 'PrepRunner', runTests, resultsFile, String(timeoutMs), ...(opts.validate ? ['--validate'] : [])];
      const r = await run(javaBin('java'), args, { timeout: processTimeout, maxBuffer: 16 * 1024 * 1024 });
      const stderr = r.stderr.replace(SANDBOX_WARNING, '');
      stdout = r.stdout + (stderr ? `\n[stderr]\n${stderr}` : '');
    } catch (e: any) {
      stdout = String(e.stdout ?? '');
      if (!fs.existsSync(resultsFile)) {
        const why = e.killed ? `Test process killed after ${processTimeout} ms` : String(e.stderr ?? '').replace(SANDBOX_WARNING, '') || String(e.message);
        return { ...emptyResult(start, usedReference, ''), compiled: true, compileError: undefined, stdout: `${why}\n${stdout}`.slice(0, MAX_STDOUT), total: tests.cases.length };
      }
    }

    const parsed = JSON.parse(fs.readFileSync(resultsFile, 'utf8')) as { passed: number; total: number; cases: CaseResult[] };
    // hidden cases stay hidden in the user's runs (and so from the tutor); a reference run shows everything
    const specCases = tests.cases as { hidden?: unknown }[];
    if (!usedReference) parsed.cases = parsed.cases.map((c) => (specCases[c.index]?.hidden === true ? redact(c) : c));
    const firstFailure = parsed.cases.find((c) => c.status !== 'pass' && c.status !== 'ran') ?? null;
    return {
      ranAt: new Date().toISOString(),
      compiled: true,
      passed: parsed.passed,
      total: parsed.total,
      allPassed: parsed.total > 0 && parsed.passed === parsed.total,
      cases: parsed.cases,
      firstFailure,
      runtimeMs: Math.round(parsed.cases.reduce((s, c) => s + (c.timeMs ?? 0), 0) * 100) / 100,
      wallMs: Date.now() - start,
      stdout: stdout.length > MAX_STDOUT ? stdout.slice(0, MAX_STDOUT) + '\n…(truncated)' : stdout,
      usedReference,
    };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/** The class the user writes: `className`, else a design problem's constructed class, else Solution. */
export function mainClass(spec: { design?: boolean; className?: string; cases?: unknown[] }): string {
  if (spec.className) return spec.className;
  const ops = (spec.cases?.[0] as { ops?: unknown[] } | undefined)?.ops;
  return spec.design && typeof ops?.[0] === 'string' ? ops[0] : 'Solution';
}

const short = (v: unknown, max = 300) => {
  const s = JSON.stringify(v);
  return s === undefined ? 'undefined' : s.length > max ? s.slice(0, max) + '…' : s;
};

export function formatRunResult(r: RunResult): string[] {
  if (!r.compiled) return ['COMPILE ERROR', r.compileError ?? ''];
  const L = [`${r.allPassed ? 'PASS' : 'FAIL'} ${r.passed}/${r.total} tests · runtime ${r.runtimeMs} ms (wall ${r.wallMs} ms)${r.usedReference ? ' · reference solution' : ''}`];
  for (const c of r.cases) {
    const mark = c.status === 'pass' ? '✓' : c.status === 'timeout' ? '⏱' : c.status === 'error' ? '!' : '✗';
    L.push(`  ${mark} ${String(c.index + 1).padStart(2)} ${c.name} (${c.timeMs} ms)${c.status === 'pass' ? '' : ` — ${c.status}`}`);
  }
  const f = r.firstFailure;
  if (f) {
    L.push('', `First failing case: #${f.index + 1} ${f.name}${f.hidden ? ` (${f.status}: its input and expected output are not shown)` : ''}`);
    if (!f.hidden) {
      L.push(`  input:    ${short(f.input)}`);
      L.push(`  expected: ${short(f.expected)}`);
      if (f.status === 'fail') L.push(`  actual:   ${short(f.actual)}`);
    }
    if (f.error) L.push(`  ${f.status === 'fail' ? 'note' : 'error'}:    ${f.error}`);
  }
  if (r.stdout.trim()) L.push('', 'stdout:', r.stdout.trim());
  return L;
}
