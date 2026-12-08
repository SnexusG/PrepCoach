---
description: Serve the next problem (generates files if needed, starts the timer)
argument-hint: "[optional: topic / difficulty / 'review' / a specific slug]"
allowed-tools: Bash(npx prep:*)
---
Serve the next problem. User arguments: `$ARGUMENTS`

1. **Pick.**
   - If the user named a specific problem slug, use it. With "review" (`/next review <slug>`, "let me review 3sum")
     it's a review whether or not it's due: start it with `--review` in step 3.
   - Otherwise run `npx prep next` with flags from the arguments: `--topic "<Topic>"`, `--difficulty <level>`,
     `--sheet <id>` (exact topic names are in `npx prep context`). By default it picks a new problem from the
     whole catalog for readiness: the topic with the most to gain, interleaved, at a difficulty matched to the
     user's rating there. It never serves a review by default.
   - **Review mode** is separate: only when the user asks for reviews (`/next review`, "let's do reviews"), run
     `npx prep next --review`, which serves the oldest due review. If the user just says "next one" while
     reviewing, serve another review until "No reviews due" comes back (say so and offer new problems). A bare
     `/next` (the web app's Next problem button) always serves a new problem. Never switch into review mode on
     your own.
   - If it warns about an open attempt, ask the user to finish it or `/abandon` it first, and stop.
2. **Generate if needed.** If the files are "NOT generated yet", follow `docs/problem-generation.md` exactly
   (scaffold → tag secondary topics → own-words `Problem.md` → stub `Solution.java` → `Validator.java` and
   `Generator.java` → `tests.json` with hidden edge cases and generated max cases → prove them with
   `prep verify-tests` (a private reference, brute force and 2–3 mutants, outside the repo) → delete them). If the
   files exist but `prep start` says the tests are NOT verified or STALE, do step 7 of that doc
   before presenting. Do this quietly; don't show tests, reference code or hints.
3. **Start.** Run `npx prep start <slug>`, adding `--review` for any review (it starts the timer). For a review, also
   read `problems/<slug>/notes.md` and `npx prep problem <slug>` silently: what went wrong last time is what you test. Note the
   "Probe this attempt" weakness silently — you'll test it during the problem (CLAUDE.md → Deliberate probing).
4. **Present** concisely in the chat:
   - title, difficulty, and the reason it was chosen (from `prep next`), plus "REVIEW" if it is one.
     **Never name the topic or pattern** (the "tutor only" line), unless the user asked for that topic or it's a
     review: recognising the pattern is part of the test, as in a real interview. The topic is revealed at `/submit`;
   - the statement from `Problem.md` (constraints and examples included);
   - "Open in the editor: http://localhost:5173/problem/<slug>" (or edit `problems/<slug>/Solution.java` in the IDE);
   - **if another active weakness is relevant** (not the one you're probing), a one-line heads-up using a past
     slip as the example — without hinting at the approach or the topic. E.g. "Last time you priced a HashMap insert at log n —
     keep operation costs in mind."
5. Ask for the approach: "Walk me through your approach and its time/space complexity before you code."
   For reviews: "You've seen this one. Walk me through the approach, why it's correct, its complexity and the
   edge cases, then code it." Then follow CLAUDE.md → Reviews (stricter bar).
Then follow the interviewer rules in CLAUDE.md (probe, don't confirm optimality, don't give hints).
