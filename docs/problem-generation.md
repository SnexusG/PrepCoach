# Lazy problem generation (tutor procedure)

Generate a problem's files the first time it is served (`prep next` / `prep start` says "NOT generated yet").

## Steps
1. `npx prep scaffold <slug>` — creates `problems/<slug>/` and `notes.md`.
   Graph problems (Clone Graph): add `--node graph`. Random-pointer list: `--node random`.
2. `npx prep tag <slug> --secondary "Topic A,Topic B"` if the problem genuinely exercises other topics
   (e.g. LRU Cache → Linked List + Arrays & Hashing). Secondary topics get half-weight rating updates.
3. Write **`Problem.md`** — in your own words (never copy LeetCode text): header line with difficulty and original
   link (**never the topic**: spotting the pattern is part of the problem, and the app reveals the topic after the
   attempt); statement; constraints; 2–3 examples; the method/class signature. No hints toward the approach, but keep every requirement the original states
   ("must run in O(log n)", "constant extra space", "without division"): the rubric scores against it.
4. Write **`Solution.java`** — a stub with the exact LeetCode signature, `// TODO` body and a dummy return.
   `ListNode` / `TreeNode` come from the harness (mention them in a comment). Design problems: just the class.
5. Write **`Validator.java`** and **`Generator.java`** in the problem dir (see below): the constraints as code, and
   a seeded generator of valid random inputs.
6. Write **`tests.json`** — 10–20 hand-made cases: the `Problem.md` examples, then edge cases: empty input, single
   element, duplicates, negatives, boundaries. **Every case except the examples gets `"hidden": true`**: the user
   sees only its verdict, so the names don't hand them the edge cases to think about.
7. **Prove the tests, privately.** In `%TEMP%/prepcoach-ref/` (never under the repo, never shown to the user):
   - a correct **reference** solution;
   - a **brute force**: the obviously correct slow version (try every pair, subset or substring), fast enough
     for inputs of size 0–12;
   - **2–3 mutants**: plausible buggy versions of the reference, the mistakes a candidate really makes on this
     problem. Ideas: off-by-one loop bounds; a missing visited set or marking visited too late; returning or
     mutating the input instead of copying it; a node created twice; a greedy choice without the sort it needs;
     integer overflow; ignoring duplicates or negatives; the brute force for the max case.

   Add the max-constraint and big random cases with the generator, expected values from the reference:
   `npx prep gen-cases <slug> --ref <ref.java> --n <max> [--count 2] [--seed 1] --name "max random" --hidden`.
   Each records its `gen: {seed, n}`, so it can be made again. Shaped max cases (a long chain, all equal, the
   answer at the far end) are hand-written or come from an extra branch in the generator.

   Run `npx prep verify-tests <slug> --ref <ref.java> --brute <brute.java> --mutant <m1.java> <m2.java> …`. It checks
   that every input respects the constraints (Validator), that the reference passes every case and gives the brute
   force's answers on 200 generated inputs (seeds 1–200, sizes 0–12), and that every mutant compiles and fails at
   least one case. When a mutant survives it prints a generated input that catches it, if one exists: add it with
   `prep add-case --hidden` and run again. If no case can catch it (the checker can't see the difference), stop and
   report a harness bug instead of serving the problem. Success is recorded in `problems/<slug>/meta.json`
   (`verified`, with a hash of the tests, the problem's helper classes and the harness: editing any of them later
   makes it stale, so verify again). Then `npx prep ref-clean`.
   For a brute-force mutant that only fails by being slow, tune the max case (size, or its own `timeoutMs`) until it
   times out while the reference passes comfortably.
8. Sanity-check that the stub compiles: `npx prep run-tests <slug>` should run (and fail) without a compile error.

## tests.json format
One case per line keeps diffs readable.

Function problems:
```json
{
  "method": "groupAnagrams",
  "compare": "unorderedNested",
  "cases": [
    {"name": "mixed example", "input": [["eat","tea","tan"]], "expected": [["eat","tea"],["tan"]]}
  ]
}
```
- `input` is the argument list (one JSON value per parameter). Types come from the Java signature.
- `compare`: `exact` (default) · `unordered` (top-level list order ignored) · `unorderedNested` (inner and outer
  order ignored) · `float` (1e-5 relative tolerance) · `checker` (problem dir has `Checker.java` with
  `public static String check(Object input, Object actual, Object expected)` returning `null` on success; it must
  validate properties only, never contain a solution).
- `inPlace: <param index>` — for `void` methods, compare that argument after the call (e.g. Rotate Image).
- `freshCopy: true` — copy problems (Clone Graph, Copy List with Random Pointer): a result that reuses any
  `ListNode`/`TreeNode`/`Node` object of the input fails.
- `nodeRefs: [1, 2]` — those `TreeNode` parameters, written `[v]`, are passed as the node with value `v` inside
  argument 0's tree (Lowest Common Ancestor: `p`/`q` must be real tree nodes, as on LeetCode).
- per case, `timeoutMs: <n>` — overrides the time limit for that case (tune a max case so brute force times out).
- per case, `hidden: true` — the user's runs (and so the tutor's) show only the verdict: no name, input, expected
  value or output. Reference runs (`--solution`, `verify-tests`) show everything.
- per case, `gen: {"seed": 7, "n": 100000}` — written by `gen-cases`; a case with `gen` and no input gets its
  input from the Generator at run time.
- `className` — defaults to `Solution`.

Design problems (operation sequences, LeetCode style):
```json
{
  "design": true,
  "cases": [
    {"name": "example", "ops": ["LRUCache","put","get"], "args": [[2],[1,1],[1]], "expected": [null,null,1]}
  ]
}
```

## Validator.java and Generator.java
Both are plain classes next to `Solution.java` (no solution logic in either; they're part of the test suite).

`Validator.validate` takes the same parameters as the method under test (design problems: `(Object ops, Object args)`;
any parameter may be `Object` to get the raw JSON, or `long[]` to see values beyond `int`) and returns `null` for a
valid input or what it breaks. Check every constraint in `Problem.md`, including the guarantees ("exactly one
solution", "the answer is unique", "every node reachable"):
```java
class Validator {
    public static String validate(int[] nums, int target) {
        if (nums.length < 2 || nums.length > 10_000) return "nums.length must be 2..10000, got " + nums.length;
        for (int x : nums) if (x < -1_000_000 || x > 1_000_000) return "value out of range: " + x;
        return null;
    }
}
```
`Generator.generate(Random rnd, int n)` returns a valid input of size about `n` (array length, node count, grid
side, number of calls; clamp it into the constraints) as an `Object[]` of arguments, or for design problems a
`Map` with `"ops"` and `"args"`. Arrays, lists, `char[][]` and level-order lists with `null`s are all fine. Vary the
value range (tiny ranges make duplicates, collisions and ties likely) and the shape, and use only `rnd`, so a seed
always gives the same input:
```java
class Generator {
    public static Object generate(Random rnd, int n) {
        int len = Math.max(2, n), r = rnd.nextBoolean() ? 3 : 1_000_000;
        int[] nums = new int[len];
        for (int i = 0; i < len; i++) nums[i] = rnd.nextInt(2 * r + 1) - r;
        return new Object[] {nums, rnd.nextInt(2 * r + 1) - r};
    }
}
```

## JSON ↔ Java conversions
| Java type | JSON |
|---|---|
| `int`, `long`, `double`, `boolean`, `String` | number / boolean / string |
| `char` | one-character string `"a"` |
| arrays, `List<…>`, `Set<…>` | arrays (nested as needed), e.g. `char[][]` ← `[["1","0"],["0","1"]]` |
| `ListNode` | `[1,2,3]`; with a cycle: `{"list":[3,2,0,-4],"pos":1}` |
| `TreeNode` | LeetCode level order with `null`s: `[3,9,20,null,null,15,7]` |
| `Node` (graph, `--node graph`) | 1-indexed adjacency list `[[2,4],[1,3],[2,4],[1,3]]` |
| `Node` (random pointer, `--node random`) | `[[7,null],[13,0],[11,4]]` |

Null `ListNode`/`TreeNode`/`Node` results are written as `[]`.

## Runner behaviour
Each case runs on its own thread (512 MB stack) with a fresh copy of the solution's classes (static fields start
clean), under a per-test limit on that thread's **CPU time** (`runner.perTestTimeoutMs`, default 2 s; a wall-clock
cap of 3× + 1 s catches code that blocks), in a JVM with a 256 MB heap. A sandbox blocks `System.exit`, file writes,
processes and sockets (Java 17–23: it uses the Security Manager, which Java 24 removed).
Results: pass / fail / timeout / error per case, first failing input with expected vs actual (design problems name
the first mismatching op), solution runtime, and anything printed to stdout. `prep run-tests` saves
`problems/<slug>/.results.json` and stores passed/total on the open attempt.
