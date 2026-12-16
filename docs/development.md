# Developing PrepCoach

Read this before changing the codebase (CLAUDE.md is the tutor's runtime prompt and points here).

npm workspaces monorepo (`core`, `cli`, `server`, `web`), TypeScript ESM, Node 20+, JDK 17+ for the test runner.
There is no build step except for `web`: the CLI and server run TypeScript directly through `tsx`.

```
npm install
npm run dev                      # `prep init`, then the API (tsx watch, :5175) and Vite (:5173, proxies /api)
npm test                         # vitest in core (the only package with tests)
npm run typecheck                # tsc in every workspace
npm test -w core -- rating       # one test file (vitest filename filter)
npm test -w core -- -t "abandon" # tests whose name matches
npx prep doctor                  # check Node, JDK, claude CLI, DB, voice model
```

**Architecture**
- `core/` holds all logic and the SQLite access: rating (rubric outcome → per-topic performance rating, `prep rescore` replays history), selection, spaced repetition, active time (`activity.ts`), the completion forecast (`forecast.ts`),
  weaknesses, sessions, queries, catalog and the Java runner. `cli/` (the `prep` commander CLI, `cli/src/index.ts`)
  and `server/` are thin layers over it. Put new behaviour in `core` and export it from `core/src/index.ts`.
- State: `data/prep.db` (better-sqlite3, WAL). Schema changes go in a new `core/src/migrations/NNN_*.sql`, applied
  in order by `migrate()` and tracked with `PRAGMA user_version`. `prep init` seeds the DB and imports the sheets
  (`data/sheets/*.json`). It also re-applies `problems/<slug>/meta.json` tags, so the DB can be rebuilt from the repo.
- `PREP_ROOT` / `PREP_DB` env vars override the repo root and DB path (`core/src/config.ts`). Tests use
  `openDb(':memory:')` and pass fixed `Date`s. Every tunable constant is in `prep.config.json`, validated by
  `validateConfig` and documented in `docs/configuration.md`. Keep those three in sync when adding a constant.
- Java runner (`core/src/javaRunner.ts`): copies `harness/*.java` and the problem's `.java` files into a temp dir,
  compiles them with `javac` and runs `PrepRunner` (256 MB heap). `PrepRunner` reads `tests.json` (function or design
  problems, compare modes, arguments converted by reflection, described at the top of `harness/PrepRunner.java`) and
  writes results JSON. Each case loads the solution's classes afresh (`CaseLoader`), is limited by its thread's CPU
  time, and runs under a Security Manager sandbox (no exit, file writes, processes or sockets). `javaRunner` redacts
  `hidden` cases unless a reference runs. `verify-tests` (`core/src/problemRun.ts`) also runs the problem's
  `Validator.java` over every input and stress-tests the reference against a brute force on `Generator.java` inputs.
  The last results are cached in `problems/<slug>/.results.json` (git-ignored).
- Problems are generated lazily: the catalog row exists, and `problems/<slug>/` (Problem.md, Solution.java,
  Validator.java, Generator.java, tests.json, notes.md) is written by the tutor following `docs/problem-generation.md`.
- `server/src/index.ts` (Express) reads state through `core` and runs tests. It never changes ratings, which only
  the CLI does. `server/src/tutor.ts` (`TutorBridge`) runs one long-lived `claude -p` stream-json process with the
  VOICE MODE prompt appended and the `tutor.allowedTools` from the config. It persists the session id and emits a
  `navigate` event when it sees `npx prep start <slug>`. `server/src/tts.ts` is local Kokoro TTS (model in
  `data/models/`). `server/src/drills.ts` writes drill sets and grades typed answers with one-off `claude -p` calls
  (structured output, no tools, run outside the repo); `core/src/drills.ts` stores sets and records results. The
  tutor's conversation is per study session and its transcript entries carry a problem `scope` for the chat view.
  `server/src/stt.ts` runs `server/stt/whisper_server.py` (faster-whisper, venv from `prep stt-setup` in `data/stt/`)
  over JSON lines and builds the vocabulary prompt; the browser does speech detection (`web/src/tutor/whisper.ts`,
  Silero VAD, assets copied to `web/public/vad/` by `web/scripts/copy-vad-assets.mjs`) and posts each utterance.
- View-only sharing (`server/src/share.ts`, the nav bar's Share button): while on, a second listener on `ports.share`
  (all interfaces) serves a production build of `web/` with `window.__PREP_READ_ONLY__` injected, so it starts in its
  read-only shell (`web/src/readOnly.ts`: Dashboard, History, Trophies, an inert tutor). Its policy is separate from
  the local one: a secret `?key=` link sets a cookie, then only GET/HEAD and the read routes in `READ_ONLY_API` pass.
  A new key is made each time sharing starts. Add a route there only if it reads, never one that writes.
- `web/` is Vite + React + Monaco + Recharts. `src/api.ts` is the API client, `src/tutor/` holds the voice
  conversation (Whisper or Web Speech recognition, barge-in, TTS playback) and the pages are in `src/pages/`.
- This file and `.claude/commands/*.md` are the tutor's runtime prompt, used by both the terminal and the
  headless voice tutor. Changing them changes tutor behaviour.
