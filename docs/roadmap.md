# Roadmap: where PrepCoach can get stronger

Written 2026-12-08 after a market comparison (LeetCode, NeetCode, AlgoMonster, AlgoExpert, interviewing.io,
HackerRank's AI interviewer, spaced-repetition apps). PrepCoach already leads on the coaching loop: a rubric-graded
interviewer that remembers you, weaknesses backed by evidence and probed on purpose, priced hints, strict reviews and
a readiness forecast. It trails on test reliability, time pressure, problem breadth, teaching content and grading
consistency. Each area below has the goal, the implementation by package, how we know it works, and a size
(S ≈ an evening, M ≈ a weekend, L ≈ several sessions).

Standing decisions this plan respects: skill-first, not sheet-first; variants count at full weight; the topic stays
hidden until submit; the app calls models only through the `claude` CLI; ratings change only through the CLI.

Order: **1 → 2 → 3 → 4 → 5 → 6.** Areas 1 and 2 fix things that make the rating wrong today; the rest add reach.

---

## 1. Test reliability (highest priority)

**Why:** a wrong solution passing (Clone Graph, 2026-12-08) inflates the rating and teaches the wrong lesson.
LeetCode's judge is hardened by millions of submissions; ours is 10–20 generated cases per problem.

### 1a. `prep verify-tests`: reference must pass, mutants must fail (M)
- **core** `problemRun.ts`: `verifyTests(slug, { reference, mutants[] })` runs `runJavaTests` with the solution
  override (already used by `run-tests --solution`) once for the reference and once per mutant. Result: reference
  pass/fail, and for each mutant the first case that killed it or `survived`.
- **cli** `prep verify-tests <slug> --ref <file> --mutant <file>…`: prints the table; exit 2 if the reference fails
  or any mutant survives. On success writes `verified` into `problems/<slug>/meta.json`:
  `{ "at": "<iso>", "mutants": 3, "harness": "<sha1 of harness/*.java>" }`.
- **core** `catalog.ts`: read `verified` with the other meta; `prep start` and the web problem header show
  "tests not verified" when it's missing or its harness hash is stale.
- **docs** `problem-generation.md` step 6: replace the manual mutant paragraph with the command; list per-pattern
  mutant ideas (off-by-one bounds, missing visited set, returning the input instead of a copy, shared node, greedy
  without sort, brute force for the max case).
- **tests** `javaRunner.test.ts`: a fixture where a mutant survives and one where all die.
- **Done when:** every newly generated problem has `verified` in meta.json, and `prep start` warns on unverified ones.

### 1b. Audit the problems already generated (S, after 1a)
- One tutor pass over `problems/*` (18 today): write 2–3 mutants each, run `verify-tests`, add cases where a mutant
  survives. No new code.
- If an audit finds a past attempt passed only because of a weak test, `prep rescore` is not enough (it trusts the
  stored pass count): note it in the attempt summary and schedule a review with `prep start <slug> --review`.

### 1c. Harness hardening (M)
- **Fresh-copy check:** `tests.json` gets `"freshCopy": true` (Clone Graph, Copy List with Random Pointer).
  `PrepRunner` collects the identity set of every `Node`/`ListNode`/`TreeNode` reachable from the arguments before
  the call and fails the case if the result reaches any of them. Document it in `problem-generation.md`.
- **Lossless output for every node type:** `canon` for `TreeNode` must detect a node reached twice (a shared
  subtree or a cycle) and return an error string, like the graph fix. A `ListNode` already detects cycles.
- **Round-trip property tests:** for each JSON ↔ Java type in the conversion table, `build(json)` then `canon` must
  give back the same JSON; plus one deliberately broken structure per type that must not.
- **Done when:** `npm test -w core` covers every row of the conversion table in `problem-generation.md`.

### 1d. Measure speed against the reference (S)
- `verify-tests` stores the reference's runtime on the max-constraint case in `meta.json` (`refMaxCaseMs`).
- `run-tests` prints "≈ N× reference" on that case. `/submit` uses it as evidence for `timeOptimality` (the tutor
  still scores; a 10× gap is a strong hint of a worse complexity tier).
- Keep the per-test timeout (`runner.perTestTimeoutMs`) as the hard stop; allow a per-case `timeoutMs` override so
  a max case can be tuned until the brute-force mutant times out while the reference passes comfortably.

### 1e. Tutor rule for bugs found mid-session (S)
- `CLAUDE.md` hard rules: if the tutor sees a wrong solution pass, it adds the failing case to `tests.json` straight
  away (allowed: `Write(problems/**)`), reruns the tests, and records the attempt on the corrected suite.
  If the checker itself is at fault, it says so and does not record until it's fixed.

---

## 2. Time pressure and interview realism

**Why:** real interviews run 35–45 minutes with no test runner. Today 1h50m on a medium costs nothing, and unlimited
test runs let you debug by trial and error.

### 2a. Time cap in the outcome (S)
- **config** `rating.interviewMinutes: { easy: 20, medium: 35, hard: 45 }`, `rating.overtimeCapFloor: 0.6`
  (validated in `config.ts`, documented in `configuration.md`).
- **core** `rating.ts`: `overtimeCap(activeSec, difficulty, cfg)`: 1 up to the limit, falling linearly to
  `overtimeCapFloor` at 2× the limit, flat after that. Added to the `Math.min` of caps in `computeOutcome`;
  `OutcomeInput` gets `activeTimeSec` and `difficulty`. Reviews use 0.75× the limit (you've solved it before).
- **core** `attempts.ts` / rescore: pass the stored `active_time_sec`; attempts without it (old rows) get no cap.
- **tests** `rating.test.ts`: under the limit, at 1.5×, at 3×, review limit, missing time.
- **Done when:** `prep rescore` shows the effect, and `/submit` names the time cap when it applied.

### 2b. Visible interview clock (S)
- **server** `index.ts`: return the open attempt's active seconds so far (computed by `core/src/activity.ts` from
  the events `POST /api/problems/:slug/activity` already records) and the difficulty's limit.
- **web** `ProblemPage.tsx`: an active-time clock, neutral under the limit, amber past it, with the limit shown
  ("35 min"), ticking locally between refreshes.

### 2c. Interview mode (M)
- **migration** `009_attempt_mode.sql`: `attempts.mode TEXT NOT NULL DEFAULT 'practice'`.
- **cli** `prep start <slug> --interview` (and `next --interview`); `prep context` shows the mode.
- **server** `index.ts` run-tests route: in interview mode return only pass/fail counts (no failing input or
  expected value) and allow `interview.maxRuns` runs (config, default 2); the tutor gets the full results.
- **tutor** `CLAUDE.md`: in interview mode the user must dry-run an example before the first run; walking a test
  feeds the `testing` habit weakness.
- **web**: mode badge, a run counter, and hidden case details.
- **Done when:** an interview-mode attempt can't see failing inputs before submit, and the run limit holds.

---

## 3. Problem breadth: variants and a bigger catalog (phase 2 of the skill-first plan)

**Why:** 150 problems, thin in some topics; reviews replay the same problem, so they can test memory instead of
understanding.

### 3a. Variants: `prep variant <parent>` (M)
- **migration** `010_variants.sql`: `problems.parent_slug TEXT REFERENCES problems(slug)`.
- **core** `catalog.ts`: `createVariant(parentSlug, { title, twist, difficultyRating })` inserts
  `<parent>--v<n>`, same primary topic and secondary topics, `generated = 0`.
- **cli** `prep variant <parent> --title "…" --twist "…"` creates the row; the tutor then generates the files with
  `problem-generation.md` plus a "Variants" section: change one constraint that changes the solution
  (sorted, streamed, k-limited, O(1) space, return all answers, an extra dimension), never a cosmetic reword.
- **core** `selection.ts`: in review mode, a problem reviewed cleanly once is served as a fresh variant next time;
  variants are normal problems for rating (full weight, as decided).
- **web** History and problem page: "variant of <parent>".
- **tests** `selection.test.ts`: a review with a clean history picks a variant; a variant counts toward its topic.
- **Done when:** a second review of a problem is a variant, generated and verified with `verify-tests`.

### 3b. More sheets (S)
- Add `data/sheets/<id>.json` files for further public lists (slugs, titles, topics, difficulty only; content
  stays generated in our own words). `prep init` imports them; selection is skill-driven, so thin topics get more
  candidates with no selection changes.
- Check for slug clashes with the existing sheets; `importSheet` already handles a problem in several sheets.

Not planned: company-tagged sets (a LeetCode Premium dataset, not ours to copy).

---

## 4. Grading consistency

**Why:** most of the rubric is the tutor's judgement, so a drifting tutor quietly skews the rating (the
independence weight change on 2026-12-08 was a calibration fix).

### 4a. Rubric anchors (S)
- `docs/rubric-anchors.md`: 6–8 short scored example attempts (strong, steered, non-optimal, messy but correct,
  hinted), each with all components and why. `/submit` step: read it before scoring.

### 4b. Calibration report: `prep calibration` (S)
- **core** `queries.ts`: per rubric component over the last N attempts: mean, spread, and how often it is exactly
  1, 0.5 or the same value every time (a sign the tutor isn't really scoring it). Also the link between hints and
  independence, and between active time and outcome.
- **cli** prints it with flags ("communication is 0.5 in 9 of the last 10 attempts").
- **Done when:** run at `/end` weekly; flags turn into rubric or anchor fixes, never into hand-edited ratings.

### 4c. Optional second grader (M, only if 4a and 4b show drift)
- **server** pattern from `drills.ts`: a one-off `claude -p` with structured output, no tools, run outside the
  repo, given the code, test results and the attempt summary, returning the rubric. If it differs from the tutor's by
  more than 0.25 on a component, the CLI prints both and the tutor must justify or take the stricter.

---

## 5. Teaching content and recognition (phase 3 of the skill-first plan)

**Why:** when a pattern is new, Socratic questions and hints are the only help; courses win here.

### 5a. Pattern notes, after the fact (M)
- `lessons/<topic>.md`, written by the tutor in its own words the first time a topic needs one: when to suspect the
  pattern (recognition cues), the Java template, the classic traps, and the problems the user has done in it.
  The Java template is compiled through the harness before saving.
- Shown only after submit or abandon (the topic is revealed then), and from the dashboard's topic list, never during
  an attempt. The tutor offers it after an abandon or when the topic rating is below 1250.
- **server/web**: `GET /api/lessons/:topic` and a Lessons view reusing the markdown rendering of Problem.md.

### 5b. Diagnosed topic drills (M)
- Extend `drills.ts` with three kinds per topic: **recognition** (read a short statement, name the pattern and
  why), **implementation** (write the core loop of the template from memory), **edge cases** (list what breaks a
  given solution). Same structured grading as today; results feed `weakness_drills` and the topic page.

---

## 6. More tracks (largest; after 1–5)

### 6a. System design (L)
- Data model already allows `track = system_design`. Add `data/sheets/system-design.json` (prompts sized for 45 min).
- **config**: `rating.rubricWeights` becomes per track (`dsa`, `system_design`); the system-design rubric is the one
  in `CLAUDE.md` (requirements, estimation, high-level design, deep dives, trade-offs). `validateConfig` and
  `computeOutcome` take the track; `record-attempt` checks the components against the track.
- **tutor**: a system-design section in `CLAUDE.md` and command variants; the voice tutor fits this well.
- **web**: a design page with a notes/diagram pane (Mermaid text the tutor can read) instead of the editor.

### 6b. Java fundamentals (M–L)
- Mostly concept Q&A, so build it on drills (structured grading) plus small harness exercises; topics as listed in
  `CLAUDE.md`. Its own rating per topic through the same `performanceRating`.

---

### Planned flows (moved from CLAUDE.md)

#### System Design track (coming soon)
Not active yet; the data model already supports `track = system_design`. Planned flow:
- `/next` serves a design prompt (e.g. "design a URL shortener", "design a rate limiter") sized for 45 minutes.
- The user drives; you act as the interviewer: clarify scope, then push on each phase in order.
- Graded rubric (0–1 each): **requirements** (functional + non-functional, scope), **estimation** (QPS,
  storage, bandwidth, back-of-envelope sanity), **high-level design** (components, APIs, data model),
  **deep dives** (the 1–2 hardest components: partitioning, caching, consistency, queues), **trade-offs**
  (alternatives considered, failure modes, bottlenecks, how it scales 10×).
- Topic ratings per area (storage, caching, messaging, consistency, scalability…), weaknesses like
  "skips capacity estimates" or "never discusses failure modes", same Elo + review machinery.

#### Java Fundamentals track (coming soon)
Not active yet; `track = java` is reserved. Planned flow:
- Mix of **concept Q&A** (explain, compare, predict-the-output) and **small coding exercises** run through
  the same harness.
- Topics: **collections** (HashMap internals, equals/hashCode, ConcurrentModificationException),
  **concurrency** (threads, executors, synchronized/volatile, locks, CompletableFuture, memory model),
  **JVM/GC** (heap layout, class loading, GC algorithms, tuning basics), **generics** (erasure, wildcards,
  PECS), **streams** (laziness, collectors, parallel pitfalls), **OOP** (SOLID, composition vs inheritance,
  immutability), **exceptions** (checked vs unchecked, try-with-resources, best practices).
- Graded on accuracy, depth, precision of terminology and code correctness; same ratings/weaknesses/reviews.

---

## Also worth doing (small)
- **Lock down the web tutor:** `tutor.permissionMode` → `dontAsk`, adding explicit allow rules for the private
  reference folder and the case-generation script runner, so only the listed tools can run (prompt rules alone can
  be argued past).
- Not planned: other languages (Java is the target), human mock interviews (use interviewing.io or Exponent for
  1–2 sessions before real interviews), hosted multi-user setup.
