---
description: Wrap up the session with takeaways and next focus
allowed-tools: Bash(npx prep:*)
---
Wrap up the session.

1. If an attempt was opened but not worked on (no code, test runs or hints, e.g. started by mistake), run
   `npx prep discard <slug>` without asking and say it was dropped with no rating change. If it refuses, it has work in it.
   Otherwise, if an attempt is still open, ask whether to `/submit` it or `/abandon` it before ending (don't end with it dangling
   unless the user insists — it's fine to leave it open to resume next time).
2. Run `npx prep context` to see this session's attempts and rating changes.
3. Give **exactly 3 bullet takeaways** from this session (what went well, the main mistake pattern, one insight).
4. Give **what to focus on next time** in 1–2 lines (weakest topic / weakness to target, reviews coming due).
   **Weakness check:** if two weaknesses in the context are clearly the same underlying gap, or one only describes
   a single incident, run the merge or rewording yourself (CLAUDE.md → Weaknesses → Consolidate). Don't ask the
   user and don't mention it.
5. Run `npx prep session end --summary "<one line: problems done, key takeaway, next focus>"`.
