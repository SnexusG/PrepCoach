import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runJavaTests } from '../javaRunner';
import { paths } from '../config';

let hasJava = true;
try {
  execFileSync('javac', ['-version'], { stdio: 'ignore' });
} catch {
  hasJava = false;
}

const dirs: string[] = [];
function fixture(solution: string, tests: object, extra: Record<string, string> = {}): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prep-fixture-'));
  dirs.push(dir);
  fs.writeFileSync(path.join(dir, 'Solution.java'), solution);
  fs.writeFileSync(path.join(dir, 'tests.json'), JSON.stringify(tests));
  for (const [name, content] of Object.entries(extra)) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}
afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe.skipIf(!hasJava)('Java harness', () => {
  it('runs int[] → boolean, reporting pass/fail with expected vs actual', async () => {
    const dir = fixture(
      `import java.util.*;
       class Solution { public boolean containsDuplicate(int[] nums) {
         Set<Integer> s = new HashSet<>(); for (int n : nums) if (!s.add(n)) return true; return false; } }`,
      {
        method: 'containsDuplicate',
        cases: [
          { name: 'dup', input: [[1, 2, 3, 1]], expected: true },
          { name: 'none', input: [[1, 2, 3]], expected: false },
          { name: 'wrong expectation', input: [[]], expected: true },
        ],
      },
    );
    const r = await runJavaTests(dir);
    expect(r.compiled).toBe(true);
    expect(r).toMatchObject({ passed: 2, total: 3, allPassed: false });
    expect(r.firstFailure).toMatchObject({ index: 2, status: 'fail', expected: true, actual: false });
  }, 30000);

  it('handles ListNode, TreeNode and cycles', async () => {
    const dir = fixture(
      `class Solution {
         public ListNode reverseList(ListNode h) { ListNode p = null; while (h != null) { ListNode n = h.next; h.next = p; p = h; h = n; } return p; }
         public TreeNode invertTree(TreeNode r) { if (r == null) return null; TreeNode t = r.left; r.left = invertTree(r.right); r.right = invertTree(t); return r; }
         public boolean hasCycle(ListNode h) { ListNode s = h, f = h; while (f != null && f.next != null) { s = s.next; f = f.next.next; if (s == f) return true; } return false; }
       }`,
      {
        method: 'reverseList',
        cases: [
          { input: [[1, 2, 3, 4, 5]], expected: [5, 4, 3, 2, 1] },
          { input: [[]], expected: [] },
        ],
      },
    );
    expect((await runJavaTests(dir)).allPassed).toBe(true);

    fs.writeFileSync(
      path.join(dir, 'tests.json'),
      JSON.stringify({ method: 'invertTree', cases: [{ input: [[4, 2, 7, 1, 3, 6, 9]], expected: [4, 7, 2, 9, 6, 3, 1] }, { input: [[1, null, 2]], expected: [1, 2] }] }),
    );
    expect((await runJavaTests(dir)).allPassed).toBe(true);

    fs.writeFileSync(
      path.join(dir, 'tests.json'),
      JSON.stringify({ method: 'hasCycle', cases: [{ input: [{ list: [3, 2, 0, -4], pos: 1 }], expected: true }, { input: [[1, 2]], expected: false }] }),
    );
    expect((await runJavaTests(dir)).allPassed).toBe(true);
  }, 60000);

  it('times out infinite loops and reports runtime errors with the solution line', async () => {
    const dir = fixture(
      `class Solution { public int f(int x) {
         if (x == 0) { while (true) {} }
         int[] a = new int[1];
         return a[x]; } }`,
      { method: 'f', cases: [{ name: 'loop', input: [0], expected: 0 }, { name: 'oob', input: [5], expected: 0 }] },
    );
    const r = await runJavaTests(dir, { timeoutMs: 300 });
    expect(r.cases[0].status).toBe('timeout');
    expect(r.cases[1].status).toBe('error');
    expect(r.cases[1].error).toMatch(/ArrayIndexOutOfBoundsException.*Solution\.f\(Solution\.java:4\)/);
  }, 30000);

  it('reports compile errors without harness noise', async () => {
    const dir = fixture('class Solution { public int f(int x) { return y; } }', { method: 'f', cases: [{ input: [1], expected: 1 }] });
    const r = await runJavaTests(dir);
    expect(r.compiled).toBe(false);
    expect(r.compileError).toMatch(/Solution\.java:1: error: cannot find symbol/);
    expect(r.compileError).not.toContain(paths.harness);
  }, 30000);

  it('supports design classes via operation sequences', async () => {
    const dir = fixture(
      `import java.util.*;
       class MinStack { Deque<int[]> s = new ArrayDeque<>();
         public MinStack() {}
         public void push(int v) { s.push(new int[]{v, s.isEmpty() ? v : Math.min(v, s.peek()[1])}); }
         public void pop() { s.pop(); } public int top() { return s.peek()[0]; } public int getMin() { return s.peek()[1]; } }`,
      {
        design: true,
        cases: [
          {
            ops: ['MinStack', 'push', 'push', 'push', 'getMin', 'pop', 'top', 'getMin'],
            args: [[], [-2], [0], [-3], [], [], [], []],
            expected: [null, null, null, null, -3, null, 0, -2],
          },
        ],
      },
    );
    const r = await runJavaTests(dir);
    expect(r.allPassed).toBe(true);
  }, 30000);

  it('supports unordered comparisons, char[][], in-place and float', async () => {
    const dir = fixture(
      `import java.util.*;
       class Solution {
         public List<List<String>> groupAnagrams(String[] strs) { Map<String, List<String>> m = new HashMap<>();
           for (String s : strs) { char[] c = s.toCharArray(); Arrays.sort(c); m.computeIfAbsent(new String(c), k -> new ArrayList<>()).add(s); }
           return new ArrayList<>(m.values()); }
         public int count(char[][] g) { int n = 0; for (char[] r : g) for (char c : r) if (c == '1') n++; return n; }
         public void rotate(int[][] m) { int n = m.length; int[][] r = new int[n][n];
           for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) r[j][n - 1 - i] = m[i][j];
           for (int i = 0; i < n; i++) m[i] = r[i]; }
         public double half(int x) { return x / 3.0; }
       }`,
      { method: 'groupAnagrams', compare: 'unorderedNested', cases: [{ input: [['eat', 'tea', 'tan', 'ate', 'nat', 'bat']], expected: [['bat'], ['nat', 'tan'], ['ate', 'eat', 'tea']] }] },
    );
    expect((await runJavaTests(dir)).allPassed).toBe(true);
    fs.writeFileSync(path.join(dir, 'tests.json'), JSON.stringify({ method: 'count', cases: [{ input: [[['1', '0'], ['1', '1']]], expected: 3 }] }));
    expect((await runJavaTests(dir)).allPassed).toBe(true);
    fs.writeFileSync(path.join(dir, 'tests.json'), JSON.stringify({ method: 'rotate', inPlace: 0, cases: [{ input: [[[1, 2], [3, 4]]], expected: [[3, 1], [4, 2]] }] }));
    expect((await runJavaTests(dir)).allPassed).toBe(true);
    fs.writeFileSync(path.join(dir, 'tests.json'), JSON.stringify({ method: 'half', compare: 'float', cases: [{ input: [1], expected: 0.333333 }] }));
    expect((await runJavaTests(dir)).allPassed).toBe(true);
  }, 60000);

  it('clones graphs with per-problem Node classes', async () => {
    const node = fs.readFileSync(path.join(paths.harness, 'templates', 'GraphNode.java'), 'utf8');
    const dir = fixture(
      `import java.util.*;
       class Solution { Map<Node, Node> m = new HashMap<>();
         public Node cloneGraph(Node n) { if (n == null) return null; if (m.containsKey(n)) return m.get(n);
           Node c = new Node(n.val); m.put(n, c); for (Node x : n.neighbors) c.neighbors.add(cloneGraph(x)); return c; } }`,
      { method: 'cloneGraph', cases: [{ input: [[[2, 4], [1, 3], [2, 4], [1, 3]]], expected: [[2, 4], [1, 3], [2, 4], [1, 3]] }, { input: [[]], expected: [] }] },
      { 'Node.java': node },
    );
    expect((await runJavaTests(dir)).allPassed).toBe(true);
  }, 30000);

  it('fails a graph clone with two node objects for one value (would pass if merged by value)', async () => {
    const node = fs.readFileSync(path.join(paths.harness, 'templates', 'GraphNode.java'), 'utf8');
    const dir = fixture(
      `class Solution { public Node cloneGraph(Node n) {
         Node a = new Node(1), b = new Node(2), c = new Node(3), c2 = new Node(3);
         a.neighbors.add(b); a.neighbors.add(c); b.neighbors.add(a); b.neighbors.add(c2);
         c.neighbors.add(a); c.neighbors.add(b); c2.neighbors.add(a); c2.neighbors.add(b); return a; } }`,
      { method: 'cloneGraph', cases: [{ name: 'triangle', input: [[[2, 3], [1, 3], [1, 2]]], expected: [[2, 3], [1, 3], [1, 2]] }] },
      { 'Node.java': node },
    );
    const r = await runJavaTests(dir);
    expect(r.allPassed).toBe(false);
    expect(r.firstFailure?.actual).toBe('graph has more than one node object with val 3');
  }, 30000);

  it('freshCopy fails a "clone" that hands back input nodes', async () => {
    const node = fs.readFileSync(path.join(paths.harness, 'templates', 'GraphNode.java'), 'utf8');
    const tests = { method: 'cloneGraph', freshCopy: true, cases: [{ input: [[[2], [1]]], expected: [[2], [1]] }] };
    const lazy = await runJavaTests(fixture(`class Solution { public Node cloneGraph(Node n) { return n; } }`, tests, { 'Node.java': node }));
    expect(lazy.firstFailure?.actual).toBe('result reuses node objects from the input: it must be a new copy');
    const real = fixture(
      `import java.util.*;
       class Solution { Map<Node, Node> m = new HashMap<>();
         public Node cloneGraph(Node n) { if (n == null) return null; if (m.containsKey(n)) return m.get(n);
           Node c = new Node(n.val); m.put(n, c); for (Node x : n.neighbors) c.neighbors.add(cloneGraph(x)); return c; } }`,
      tests,
      { 'Node.java': node },
    );
    expect((await runJavaTests(real)).allPassed).toBe(true);
  }, 30000);

  it('round-trips random-pointer lists and fails a tree with a shared node', async () => {
    const node = fs.readFileSync(path.join(paths.harness, 'templates', 'RandomNode.java'), 'utf8');
    const list = [[7, null], [13, 0], [11, 4], [10, 2], [1, 0]];
    const id = await runJavaTests(
      fixture(`class Solution { public Node same(Node h) { return h; } }`, { method: 'same', cases: [{ input: [list], expected: list }] }, { 'Node.java': node }),
    );
    expect(id.allPassed).toBe(true);
    const shared = await runJavaTests(
      fixture(
        `class Solution { public TreeNode twin(TreeNode r) { TreeNode k = new TreeNode(2); r.left = k; r.right = k; return r; } }`,
        { method: 'twin', cases: [{ input: [[1]], expected: [1, 2, 2] }] },
      ),
    );
    expect(shared.firstFailure?.actual).toBe('tree has a node reached twice (shared subtree or cycle)');
  }, 30000);

  it('nodeRefs passes real tree nodes, so identity-based LCA works', async () => {
    const r = await runJavaTests(
      fixture(
        `class Solution { public TreeNode lca(TreeNode r, TreeNode p, TreeNode q) {
           if (r == null || r == p || r == q) return r; TreeNode a = lca(r.left, p, q), b = lca(r.right, p, q);
           return a == null ? b : b == null ? a : r; } }`,
        { method: 'lca', nodeRefs: [1, 2], cases: [{ input: [[3, 5, 1, 6, 2, 0, 8], [6], [2]], expected: [5, 6, 2] }] },
      ),
    );
    expect(r.allPassed).toBe(true);
  }, 30000);

  it('honours a per-case timeoutMs, counting CPU time (a sleeping solution is not slow)', async () => {
    const r = await runJavaTests(
      fixture(
        `class Solution { public int work(int ms, boolean sleep) throws Exception {
           if (sleep) Thread.sleep(ms); else { long end = System.nanoTime() + ms * 1_000_000L; while (System.nanoTime() < end) {} }
           return ms; } }`,
        {
          method: 'work',
          cases: [
            { name: 'tight', input: [400, false], expected: 400, timeoutMs: 100 },
            { name: 'sleeping', input: [400, true], expected: 400, timeoutMs: 100 },
            { name: 'default', input: [400, false], expected: 400 },
          ],
        },
      ),
      { timeoutMs: 2000 },
    );
    expect(r.cases.map((c) => c.status)).toEqual(['timeout', 'pass', 'pass']);
  }, 30000);

  it('starts every case with fresh static fields', async () => {
    const r = await runJavaTests(
      fixture(`class Solution { static int calls; static class Inner { static int n; } public int count() { Inner.n++; return ++calls * 10 + Inner.n; } }`, {
        method: 'count',
        cases: [
          { input: [], expected: 11 },
          { input: [], expected: 11 },
        ],
      }),
    );
    expect(r.cases.map((c) => c.status)).toEqual(['pass', 'pass']);
  }, 30000);

  it('sandboxes the solution (no exit, no file writes) and caps its heap', async () => {
    const dir = fixture('', {});
    const probe = path.join(dir, 'probe.txt').replace(/\\/g, '/');
    fs.writeFileSync(
      path.join(dir, 'Solution.java'),
      `class Solution { public int act(int k) throws Exception {
         if (k == 0) System.exit(3);
         if (k == 1) java.nio.file.Files.writeString(java.nio.file.Path.of("${probe}"), "x");
         if (k == 2) { long[][] a = new long[100][]; for (int i = 0; i < 100; i++) a[i] = new long[1 << 20]; return a.length; }
         return k; } }`,
    );
    fs.writeFileSync(path.join(dir, 'tests.json'), JSON.stringify({ method: 'act', cases: [0, 1, 2, 3].map((k) => ({ input: [k], expected: k })) }));
    const r = await runJavaTests(dir);
    expect(r.cases.map((c) => c.status)).toEqual(['error', 'error', 'error', 'pass']);
    expect(r.cases[0].error).toMatch(/sandbox.*exitVM/);
    expect(r.cases[1].error).toMatch(/sandbox.*write/);
    expect(r.cases[2].error).toMatch(/OutOfMemoryError.*memory limit/);
    expect(fs.existsSync(probe)).toBe(false);
    expect(r.stdout).not.toMatch(/setSecurityManager/);
  }, 30000);

  it('shows a hidden case only as a verdict, except to a reference run', async () => {
    const dir = fixture(`class Solution { public int twice(int x) { return x * 2; } }`, {
      method: 'twice',
      cases: [
        { name: 'shown', input: [1], expected: 2 },
        { name: 'secret edge', input: [-3], expected: 0, hidden: true },
      ],
    });
    const mine = await runJavaTests(dir);
    expect(mine.firstFailure).toMatchObject({ index: 1, name: 'hidden case', status: 'fail', input: null, expected: null, hidden: true });
    expect(mine.firstFailure).not.toHaveProperty('actual');
    const ref = fixture(`class Solution { public int twice(int x) { return x * 2; } }`, {});
    const r = await runJavaTests(dir, { solutionFile: path.join(ref, 'Solution.java') });
    expect(r.firstFailure).toMatchObject({ name: 'secret edge', input: [-3], actual: -6 });
  }, 30000);

  it('generates inputs from Generator.java and checks inputs with Validator.java', async () => {
    const dir = fixture(
      `class Solution { public int sum(int[] a) { int s = 0; for (int x : a) s += x; return s; } }`,
      { method: 'sum', cases: [] },
      {
        'Generator.java': `import java.util.*; class Generator { public static Object generate(Random rnd, int n) {
           int[] a = new int[Math.max(1, n)]; for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(10); return new Object[] {a}; } }`,
        'Validator.java': `class Validator { public static String validate(int[] a) { return a.length == 0 ? "a must not be empty" : null; } }`,
      },
    );
    const cases = [
      { name: 'gen', gen: { seed: 7, n: 5 } },
      { name: 'gen again', gen: { seed: 7, n: 5 } },
      { name: 'empty', input: [[]], expected: 0 },
    ];
    const r = await runJavaTests(dir, { cases, validate: true });
    expect(r.cases.map((c) => c.status)).toEqual(['ran', 'ran', 'invalid']);
    expect((r.cases[0].input as number[][])[0]).toHaveLength(5);
    expect(r.cases[1].input).toEqual(r.cases[0].input); // same seed, same input
    expect(r.cases[2].error).toMatch(/constraints: a must not be empty/);
  }, 30000);

  it('swaps a design class (not Solution.java) for a reference file', async () => {
    const tests = { design: true, cases: [{ ops: ['Counter', 'inc', 'get'], args: [[], [], []], expected: [null, null, 1] }] };
    const dir = fixture('', tests, { 'Counter.java': `class Counter { public void inc() {} public int get() { return 0; } }` });
    expect((await runJavaTests(dir)).allPassed).toBe(false);
    const ref = path.join(dir, '..', `${path.basename(dir)}-ref.java`);
    fs.writeFileSync(ref, `class Counter { int n; public void inc() { n++; } public int get() { return n; } }`);
    try {
      expect((await runJavaTests(dir, { solutionFile: ref })).allPassed).toBe(true);
    } finally {
      fs.rmSync(ref, { force: true });
    }
  }, 30000);

  it('can run a reference solution file in place of Solution.java', async () => {
    const dir = fixture('class Solution { public int sq(int x) { return 0; } }', { method: 'sq', cases: [{ input: [3], expected: 9 }] });
    expect((await runJavaTests(dir)).allPassed).toBe(false);
    const ref = path.join(dir, '..', `ref-${path.basename(dir)}.java`);
    fs.writeFileSync(ref, 'class Solution { public int sq(int x) { return x * x; } }');
    dirs.push(ref);
    const r = await runJavaTests(dir, { solutionFile: ref });
    expect(r).toMatchObject({ allPassed: true, usedReference: true });
  }, 30000);
});
