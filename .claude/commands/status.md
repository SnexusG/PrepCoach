---
description: Progress summary — ratings, trend, weaknesses, completion, reviews
allowed-tools: Bash(npx prep:*)
---
Run `npx prep stats` and `npx prep weakness list`, then summarise in ~8–12 lines:

- overall DSA rating, label, 7d / 30d trend;
- the **readiness forecast** line (next level, projected date and range, rating gained per problem, pace per week,
  goal date and whether they are on track) exactly as `npx prep stats` prints it; collection progress
  (e.g. NeetCode 150 solved %) is secondary — one short mention at most;
- strongest and weakest topics (mark low-confidence ones with "*");
- active and improving weaknesses (the top 3 by times seen), plus what was resolved recently;
- reviews due today and in the next 7 days;
- one concrete recommendation for what to focus on next.
The dashboard at http://localhost:5173/dashboard shows the charts.
