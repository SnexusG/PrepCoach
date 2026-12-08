# PrepCoach

A local-only interview-prep coach for big-tech interviews. **Claude Code is the tutor**: it serves problems,
runs the approach discussion like an interviewer, gives tiered hints and reviews your code. PrepCoach provides
everything a chat is bad at: a Java editor with a test runner, a deterministic rating engine, weakness tracking
with practice drills, spaced-repetition reviews, a progress dashboard with a readiness forecast, and a
**hands-free voice conversation** with the tutor.

No LLM API key is needed: the tutor (and the drill-question writer) run on your Claude subscription through the
`claude` CLI, and nothing in PrepCoach calls an LLM API directly.

- **Track:** DSA in Java 17, aimed at overall interview readiness rather than finishing a list. The catalog comes from
  NeetCode 150 / Blind 75, which are optional collections for tracking progress. System Design and Java Fundamentals are reserved for later.
- **State:** SQLite (`data/prep.db`). All ratings and state changes go through the `prep` CLI.

```
 you ──voice/typing──▶ browser (localhost:5173) ──▶ local server (5175) ──▶ headless Claude Code (the tutor)
                        editor · tests · dashboard        │                    runs `npx prep …`
                                                          └──▶ SQLite + problems/ on disk ◀──┘
```

## Requirements

| | Version | Why |
|---|---|---|
| Node.js | 20+ | server, web app, `prep` CLI |
| JDK | 17+ (`javac` and `java` on PATH, or `JAVA_HOME`) | compiles and tests your solutions |
| Claude Code | logged in (run `claude` once) | the tutor |
| Python + NVIDIA GPU | Python 3.9+, CUDA-capable GPU (optional) | accurate local speech recognition (Whisper); without them voice input uses the browser |
| Chrome or Edge | recent | fallback voice input (Web Speech API) |

## Setup

```bash
npm install
npx prep doctor      # checks Node, JDK, the claude CLI, the database and the voice models
npx prep stt-setup   # optional, recommended: local Whisper speech recognition (Python venv + ~1.6 GB model)
npm run dev          # runs `prep init`, then starts the API (5175) and the web app (5173)
```

Open **http://localhost:5173**. The first `npm run dev` downloads the Kokoro voice model (~310 MB) into
`data/models/`. That happens once, in the background.

**Speech recognition.** With `prep stt-setup` done, what you say is transcribed locally by Whisper
(`large-v3-turbo` on an NVIDIA GPU, or `small.en` on the CPU), primed with the current problem, the names in your
code and programming terms, so "HashMap", "deque" or "O of n log n" come through right. Speech detection runs in
the browser; a pause ends your turn (**Pause to send** in the tutor's ⚙ settings). If the helper isn't available,
voice input falls back to Chrome/Edge's built-in recognition. See `stt` in `docs/configuration.md`.

## Practising

### By voice (recommended)
1. On the home page, click **🎙 Start with voice** (or say *"let's start a session"* with the mic on).
2. The tutor greets you with your status and serves a problem. The problem page opens automatically:
   statement, editor and tests on screen, tutor panel underneath.
3. Talk through your approach and its complexity. The tutor probes edge cases and asks "can you do better?",
   without giving the answer away.
4. Code in the editor (it autosaves to `problems/<slug>/Solution.java`). **Run tests** with Ctrl+Enter.
5. Say *"I'm done"* or press **Submit** to get the interviewer review. Your rating, weaknesses and review queue
   update and the dashboard reflects them right away.
6. Between problems, open **Drill** for **Mixed practice**: quick questions (multiple choice, typed answers,
   spot-the-bug, fix-the-code) across your focus areas, written from your actual slips. Or practise one area.

**How the voice works**
- **Hands-free.** The mic stays open, and a short pause sends your turn. Pause length is set in ⚙.
- **Barge-in.** Talking over the tutor interrupts it.
- **Natural replies.** The tutor speaks with a local neural voice (Kokoro). Pick the voice and speed in ⚙.
- **Headphones** work best. A filter drops speech that mostly repeats what the tutor just said, but headphones
  are more reliable.
- **Privacy.** With the Whisper helper, speech recognition runs on your machine. Only the browser fallback sends
  mic audio to Google (Chrome) or Microsoft (Edge).
- **One problem at a time.** The chat shows the current problem's conversation ("Chat for …"); earlier messages
  are behind *show earlier*. Each study session starts a fresh tutor conversation.

The quick-action buttons (Start session, Next problem, Hint, Submit, Drill, End) and the text box work too.

### In the terminal
Run `claude` in the repo and use the same slash commands. The web editor and dashboard still work alongside:

| Command | What it does |
|---|---|
| `/prep-start` | start a session: status, then a warm-up drill or the first problem |
| `/next` | serve the next problem (generates its files on first use, starts the timer) |
| `/hint` | tiered hint (nudge → pattern → approach → full solution). The cost is announced first and every level is logged |
| `/submit` | interviewer review, follow-ups, records the attempt |
| `/abandon` | give up (counts as a loss in the rating; the problem stays unsolved and comes back later) |
| `/status` | progress summary |
| `/drill` | quick practice drill in the chat (`/drill all`, `/drill 2`, `/drill complexity`) |
| `/end` | wrap up with three takeaways and the next focus |

## Pages

- **Home** `/`: one obvious next step (start a session, resume the open problem, or the next problem), the
  readiness forecast, quick facts, and Mixed practice.
- **Drill** `/drill`: Mixed practice across your focus areas, or practice on one; each answer gets feedback and
  an explanation.
- **Dashboard** `/dashboard`: rating, trend and label; readiness forecast (when you reach the next level) with a goal date; topic ratings
  (weakest first, hatched = low confidence); rating over time; weaknesses with recent slips; reviews due; progress
  through a collection (optional); recent attempts.
- **Problem** `/problem/<slug>`: statement, Monaco Java editor (picks up edits from your IDE), test runner,
  active-time timer, hint level.
- **History** `/history`: every attempt with filters. Click one for rubric, rating changes, hints,
  weaknesses, notes and code.

## How rating works

- **Outcome.** Each attempt gets an outcome score from 0 to 1. Correctness comes from the tests. The tutor
  scores time and space optimality, approach, code quality and communication. Independence is scaled by hints.
  Each hint level caps the maximum outcome, failing tests cap it at `0.5 × passed/total`, and a solution that isn't
  optimal is capped at 0.5 (time) or 0.65 (space) and comes back as a review.
- **Topic rating.** The rating your outcomes support: the R at which the expected scores (Elo formula) against
  the problems you played match your outcomes. It starts from 3 phantom average attempts at 1200, recent attempts
  count more, secondary topics and reviews count at half weight. Scoring 0.5 on mediums (1400) puts you at 1400;
  a steady 0.85 on mediums settles around 1700.
- **Overall.** The overall DSA rating averages the topic ratings by interview frequency. Topics you haven't tried
  count at 1200, so it measures readiness across the whole track.
- **Problem choice.** Not tied to a sheet: from the whole catalog, the tutor serves the topic with the most
  readiness to gain (frequent, weak or untested), mixes topics, and matches difficulty to your rating there. The
  topic isn't named until you submit — spotting the pattern is part of the interview.
- **Forecast.** When you reach the next level, from the rating you gain per problem and your problems a week.
- **Reviews.** Only problems you struggled with (failed tests, a pattern hint or more, heavy steering) are
  scheduled for spaced-repetition review; a clean review takes them off the list.
- **Weaknesses.** General skill gaps (e.g. "not comfortable with the cost of Java collection operations"), each
  with the specific slips as evidence. The tutor probes one active weakness per problem and runs short `/drill`
  warm-ups on them; a weakness resolves after repeated clean demonstrations on real problems.

Every constant is in [`prep.config.json`](prep.config.json). See [docs/configuration.md](docs/configuration.md).

## CLI

`npx prep <command>` (add `--json` for machine output). Most-used:

```
prep doctor                 check prerequisites
prep context | stats        status for the tutor / progress summary
prep next | start <slug>    pick / start a problem
prep run-tests <slug>       compile and test Solution.java
prep reviews                spaced-repetition queue
prep weakness list | focus   your weaknesses / which one to probe or drill next
prep stt-setup              install local Whisper speech recognition
prep set --sheet neetcode150             # collection shown for progress (problems come from the whole catalog)
prep set --target-date 2027-03-31        # goal date for reaching the next level ("none" clears it)
prep backup                 copy the DB to data/backups/prep-<timestamp>.db
```

Run `npx prep --help` for everything.

## Project layout

```
core/      shared library: DB + migrations, rating, selection, spaced repetition, weaknesses and drills,
           active time, readiness forecast, Java runner
cli/       the `prep` CLI (single source of truth for state)
server/    Express API, voice-tutor bridge (headless Claude Code), drill writer/grader, local TTS (Kokoro),
           stt/ = the Whisper speech-recognition helper (Python)
web/       Vite + React app (home, drill, dashboard, problem page, history, voice)
harness/   Java test harness (per-test timeout, ListNode/TreeNode/design problems)
problems/  one folder per problem: Problem.md, Solution.java, tests.json, Validator.java, Generator.java, notes.md, meta.json
scripts/   fetch-neetcode.mjs rebuilds data/sheets/ from NeetCode's public data
data/      sheets (catalogs). Generated and ignored by git: prep.db, backups/, models/, tutor/, stt/
.claude/   slash commands; CLAUDE.md holds the tutor instructions
```

## Backups and data

- `npm run backup` (or `npx prep backup`) snapshots the database to `data/backups/`.
- `data/prep.db`, backups, the voice and speech models, the Whisper environment and tutor transcripts
  (including archived conversations in `data/tutor/archive/`) are git-ignored.
- `problems/` (your code and notes) is tracked.

## Troubleshooting

- **The tutor never answers.** Run `npx prep doctor`. Claude Code must be installed and logged in.
- **No voice.** Click anywhere on the page once (browsers block audio until you interact). If the neural voice
  fails, it falls back to the browser voice.
- **The mic cuts you off.** Raise "Pause to send" in ⚙.
- **Speech recognition is poor.** Check ⚙ shows "Whisper ready"; if not, run `npx prep stt-setup` and restart
  `npm run dev` (`npx prep doctor` shows its state).
- **Port in use.** Change `ports` in `prep.config.json`.
