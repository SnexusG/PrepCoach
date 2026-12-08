---
description: Submit the current solution for an interviewer-style review and record the attempt
argument-hint: "[optional slug]"
allowed-tools: Bash(npx prep:*), Read
---
Review and record the user's solution. Arguments: `$ARGUMENTS`

1. **Gather facts.** Identify the slug (arguments, or the open attempt in `npx prep context`).
   Read `problems/<slug>/Solution.java` and run `npx prep run-tests <slug>` yourself (this stores the fresh
   result on the attempt). Never rely on memory of earlier runs. If it says the tests are NOT verified or STALE,
   prove them first (`docs/problem-generation.md` step 6), then run the user's tests again. When it prints the
   slowest-case comparison with the reference, a large gap (≈10× or more) is evidence for a worse time tier:
   confirm it in their code before scoring `timeOptimality`, never score on timing alone.
2. **Review like an interviewer** — concise, grounded in the actual code and test output. Start by **revealing the
   topic/pattern** (`npx prep problem <slug>`) if it wasn't named when the problem was served, and ask whether
   they recognised it — that's part of `approach`:
   - correctness: test result; if failing, show the first failing case and ask them to find the cause
     (don't fix it). Offer to keep working instead of recording, unless they want to submit as is.
   - time and space complexity of *their* code (ask them to state it first if they haven't);
   - edge cases handled / missed; code quality and Java idioms;
   - how it compares to the optimal approach, **separately for time and for space** — if theirs is optimal say so
     now; if not, say which one isn't, that the better complexity exists, and (since they're submitting) briefly
     explain the better idea. A non-optimal submission is capped (time 0.5, space 0.65) and comes back as a review.
3. **Ask 1–2 follow-up questions** (on a review 2–3, each building on the previous answer: CLAUDE.md → Reviews),
   e.g. "what if the input were streamed?", "what if values were huge?", "can you do it in O(1) space?". Wait for answers before recording; their answers count toward
   communication.
4. **Record.** Pick rubric scores using the calibration table in CLAUDE.md. For each mistake, name the general
   skill gap behind it (CLAUDE.md → Weaknesses) and match it to an active weakness first:
   `--seen "ID: the specific slip"` for an instance of an existing gap, `--handled "ID: what they did right"`
   for one this problem tested that they handled cleanly unprompted, and at most one
   `--weakness "area[/Topic] :: general gap :: the specific slip"` for a gap nobody has logged yet. Then run:
   If you probed a weakness this attempt, add `--probe <id>` with its `--handled` or `--seen` (an unanswered or
   untested probe: leave it out). Then run:
   `npx prep record-attempt <slug> --rubric "timeOptimality=…,spaceOptimality=…,approach=…,codeQuality=…,communication=…,independence=…" [--probe ID] [--seen "ID: …"] [--handled "ID: …"] [--weakness "…"] --summary "<1–2 sentences: approach, outcome, key mistake>"`
   (hints are taken from the log automatically).
5. **Report the rating change in one line** using the CLI's numbers (e.g. "Linked List 1236 → 1251 (+15), review Nov 15
   since you needed the pattern hint"). Only struggles are reviewed: say "no review needed" for a clean solve, and
   "that one's off your review list" when the CLI says it graduated.
   Mention weakness status changes briefly.
   If the CLI printed a `Rewards:` line (streak, badges, quests, level up, personal bests), celebrate it in **one**
   upbeat sentence using exactly what it says, e.g. "That's a 5-day streak, and you just earned Clean Sheet!".
   A level up ("level up: Interview-ready!") deserves a little more enthusiasm. The web app shows its own animation,
   so don't describe it.
6. **Append takeaways** to `problems/<slug>/notes.md`: date, outcome, approach used, complexity, mistakes,
   key insight, follow-up answers — 4–6 bullets.
7. Offer `/next` (or `/end`).
