import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { paths, type PrepConfig } from './config';
import type { DB } from './db';
import { getProblem, recordTestRun } from './attempts';
import { problemFiles, readProblemMeta, writeProblemMeta, type TestsVerification } from './catalog';
import { mainClass, runJavaTests, type RunResult } from './javaRunner';

export type ProblemRunResult = RunResult & { slug: string };

/**
 * Runs a problem's tests exactly like `prep run-tests`: compiles Solution.java (or a private reference),
 * and — for the user's own solution — saves `.results.json` and updates the open attempt.
 * Shared by the CLI and the web server so both behave identically.
 */
export async function runProblemTests(
  db: DB,
  cfg: PrepConfig,
  slug: string,
  opts: { solutionFile?: string } = {},
): Promise<ProblemRunResult> {
  getProblem(db, slug);
  const files = problemFiles(slug);
  if (!fs.existsSync(files.tests)) throw new Error(`No tests.json for "${slug}" yet — generate the problem files first.`);
  const r = await runJavaTests(files.dir, { solutionFile: opts.solutionFile, timeoutMs: cfg.runner.perTestTimeoutMs });
  const result = { slug, ...r };
  if (!opts.solutionFile) {
    fs.writeFileSync(files.results, JSON.stringify(result, null, 2));
    if (r.compiled) recordTestRun(db, slug, r.passed, r.total);
  }
  return result;
}

/**
 * Runs the user's Solution.java against cases they typed (custom input, optional expected). Nothing is saved:
 * no `.results.json`, no attempt update, so it never affects ratings or the tutor's view of the real tests.
 */
export async function runCustomTests(cfg: PrepConfig, slug: string, cases: unknown[]): Promise<ProblemRunResult> {
  const files = problemFiles(slug);
  if (!fs.existsSync(files.tests)) throw new Error(`No tests.json for "${slug}" yet — generate the problem files first.`);
  const r = await runJavaTests(files.dir, { cases, timeoutMs: cfg.runner.perTestTimeoutMs });
  return { slug, ...r };
}

/** Last saved test run for a problem (written by the CLI or the web server), or null. */
export function readLastResults(slug: string): ProblemRunResult | null {
  const f = problemFiles(slug).results;
  if (!fs.existsSync(f)) return null;
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8')) as ProblemRunResult;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- test verification

/**
 * Hash of everything that decides whether a solution passes: the harness, tests.json and the problem's helper
 * classes (Checker.java, Node.java…), but not the class the user writes. A verification is stale when it changes.
 */
export function suiteHash(slug: string, harnessDir = paths.harness): string {
  const files = problemFiles(slug);
  const spec = JSON.parse(fs.readFileSync(files.tests, 'utf8'));
  const main = `${mainClass(spec)}.java`;
  const list = [
    ...fs.readdirSync(harnessDir).filter((f) => f.endsWith('.java')).sort().map((f) => path.join(harnessDir, f)),
    files.tests,
    ...fs.readdirSync(files.dir).filter((f) => f.endsWith('.java') && f !== main && f !== 'Solution.java').sort().map((f) => path.join(files.dir, f)),
  ];
  const h = crypto.createHash('sha1');
  for (const f of list) h.update(path.basename(f)).update(String.fromCharCode(0)).update(fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
  return h.digest('hex');
}

export type TestsStatus = { state: 'verified'; verified: TestsVerification } | { state: 'unverified' | 'stale' | 'none' };

/** Whether a problem's tests were verified with `prep verify-tests` against the current harness and tests. */
export function testsStatus(slug: string): TestsStatus {
  if (!problemFiles(slug).generated) return { state: 'none' };
  const v = readProblemMeta(slug)?.verified;
  if (!v) return { state: 'unverified' };
  return v.suiteHash === suiteHash(slug) ? { state: 'verified', verified: v } : { state: 'stale' };
}

export interface MutantResult {
  file: string;
  compiled: boolean;
  /** The first case that caught it (fail, timeout or error), or null if it passed everything. */
  killedBy: { index: number; name: string; status: string } | null;
}

export interface VerifyResult {
  slug: string;
  ok: boolean;
  reference: ProblemRunResult;
  mutants: MutantResult[];
  verified: TestsVerification | null;
}

export const MIN_MUTANTS = 2;

/**
 * Proves a problem's tests: the reference must pass every case and each mutant (a plausible buggy version) must
 * compile and fail at least one. On success records the verification in meta.json. Nothing else is saved.
 */
export async function verifyTests(
  db: DB,
  cfg: PrepConfig,
  slug: string,
  opts: { reference: string; mutants: string[] },
): Promise<VerifyResult> {
  if (opts.mutants.length < MIN_MUTANTS) throw new Error(`Give at least ${MIN_MUTANTS} mutants (plausible buggy versions of the reference).`);
  for (const f of [opts.reference, ...opts.mutants]) if (!fs.existsSync(f)) throw new Error(`No such file: ${f}`);
  const reference = await runProblemTests(db, cfg, slug, { solutionFile: opts.reference });
  const mutants: MutantResult[] = [];
  for (const file of opts.mutants) {
    const r = await runProblemTests(db, cfg, slug, { solutionFile: file });
    const k = r.firstFailure;
    mutants.push({ file, compiled: r.compiled, killedBy: r.compiled && k ? { index: k.index, name: k.name, status: k.status } : null });
  }
  const ok = reference.allPassed && mutants.every((m) => m.compiled && m.killedBy);
  let verified: TestsVerification | null = null;
  if (ok) {
    const slowest = reference.cases.reduce((a, c) => (c.timeMs > a.timeMs ? c : a), reference.cases[0]);
    verified = {
      at: new Date().toISOString(),
      mutants: mutants.length,
      suiteHash: suiteHash(slug),
      ...(slowest ? { refSlowestCase: { index: slowest.index, name: slowest.name, ms: slowest.timeMs } } : {}),
    };
    writeProblemMeta(slug, { verified });
  }
  return { slug, ok, reference, mutants, verified };
}

/** "you 12.3 ms vs reference 4.1 ms (≈3×)" on the reference's slowest case, when both ran it. */
export function compareToReference(r: RunResult, v: TestsVerification | undefined): string | null {
  const ref = v?.refSlowestCase;
  const mine = ref && r.cases.find((c) => c.index === ref.index);
  if (!ref || !mine || mine.status !== 'pass') return null;
  const ratio = ref.ms > 0 ? mine.timeMs / ref.ms : 1;
  return `Slowest reference case "${ref.name}": you ${mine.timeMs} ms vs reference ${ref.ms} ms (≈${ratio < 10 ? ratio.toFixed(1) : Math.round(ratio)}×)`;
}

/**
 * Appends one case to tests.json (rewritten one case per line), so the tutor never has to read a file that can be
 * megabytes. `c` is a case object: {input, expected} or, for design problems, {ops, args, expected}. Returns the
 * new case count. Editing tests.json makes a verification stale, as it should.
 */
export function addTestCase(slug: string, c: Record<string, unknown>): number {
  const file = problemFiles(slug).tests;
  if (!fs.existsSync(file)) throw new Error(`No tests.json for "${slug}" yet.`);
  const raw = fs.readFileSync(file, 'utf8');
  const spec = JSON.parse(raw) as { design?: boolean; cases: Record<string, unknown>[] };
  const need = spec.design ? ['ops', 'args', 'expected'] : ['input', 'expected'];
  const missing = need.filter((k) => !(k in c));
  if (missing.length) throw new Error(`Case is missing ${missing.join(', ')} (${spec.design ? 'design' : 'function'} problem).`);
  if (typeof c.name !== 'string' || !c.name.trim()) throw new Error('Case needs a "name".');
  if (spec.cases.some((x) => x.name === c.name)) throw new Error(`A case named "${c.name}" already exists.`);
  spec.cases.push(c);
  const { cases, ...head } = spec;
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const headLines = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  const out = ['{', ...headLines, '  "cases": [', cases.map((x) => `    ${JSON.stringify(x)}`).join(`,${eol}`), '  ]', '}', ''].join(eol);
  fs.writeFileSync(file, out);
  return cases.length;
}
