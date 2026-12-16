---
description: Start a PrepCoach session — status, then a warm-up or the first problem
argument-hint: "[optional: e.g. 'focus on graphs']"
allowed-tools: Bash(npx prep:*)
---
Start a tutoring session.

1. Run `npx prep session start`, then `npx prep context`.
2. Greet the user with a **3–4 line status**, no more:
   - overall DSA rating + label + 7-day trend, and the readiness forecast (next level and when, from the context);
   - the 2–3 weakest attempted topics (flag low confidence), and the most important active weakness;
   - reviews due today (mention them only; they're a separate mode the user starts by asking for reviews), and
     any open or abandoned-unsolved problem.
   On a brand-new profile, say so in one line instead.
3. Problems are picked for readiness from the whole catalog, at a difficulty matched to the user's rating, so
   there's nothing to confirm. If the user asked for a focus in the arguments (`$ARGUMENTS`), remember it for
   `/next` (`--topic`, `--difficulty`, or `--sheet` to stick to one collection).
4. If there is an open (in-progress) attempt, ask whether to resume it or abandon it (`/abandon`).
5. Offer a **2–3 minute warm-up drill**
   on the "next to drill" weakness from the context ("Quick warm-up on operation costs, or straight to a
   problem?") — in the web app point them to the Warm-up & Revise page (http://localhost:5173/drill), in the terminal run
   `/drill`; otherwise `/next`.
