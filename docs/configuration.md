# Configuration — `prep.config.json`

Every tuning constant lives in `prep.config.json` at the repo root. It is validated on load (the CLI and server
refuse to start with a clear message if something is inconsistent). Restart `npm run dev` after editing.

Changing rating constants affects **future** attempts only; past rating changes are stored per attempt.

## `rating`
| Key | Default | Meaning |
|---|---|---|
| `initial` | 1200 | starting rating for every topic |
| `difficultyRatings` | easy 1100 · medium 1400 · hard 1700 | the "opponent" rating of a problem in the Elo update (a problem can override it via `prep tag --rating`) |
| `kFactor.provisional` / `provisionalAttempts` / `standard` | 48 / 5 / 24 | Elo K: bigger moves for a topic's first 5 attempts, then steadier |
| `secondaryTopicWeight` | 0.5 | how much secondary topics move relative to the primary topic |
| `reviewWeight` | 0.5 | rating weight of a review attempt |
| `rubricWeights` | correctness 0.35, optimality 0.2, approach 0.15, codeQuality 0.1, communication 0.1, independence 0.1 | outcome = weighted rubric; **must sum to 1** |
| `partialCorrectnessFactor` | 0.7 | correctness credit when some (not all) tests pass is `passed/total × 0.7` |
| `abandonOutcome` | 0 | outcome an abandoned attempt scores in the Elo update: 0 = a full loss against the problem (rating drops by `K × expected`); the problem still stays unsolved and gets no review |
| `hintCaps` | 1, 0.85, 0.7, 0.5, 0.25 | max outcome after hint level 0–4 (non-increasing, 5 entries) |
| `hintNames` | none, nudge, pattern, approach, full solution | display names of hint levels |
| `steeringCapFloor` | 0.4 | caps the outcome when the tutor steered you to the solution without formal hints: max outcome = `0.4 + 0.6 × independence` (tutor-scored), so heavy steering (0.5) caps like a pattern hint (0.7). The lower of this and the hint cap applies |
| `confidence.lowAttempts` / `fullAttempts` / `minWeight` | 3 / 10 / 0.1 | topics with < 3 attempts are flagged low-confidence; confidence weight ramps to 1 at 10 attempts (used for the overall rating) |
| `labels` | Beginner 0 · Developing 1200 · Interview-ready 1400 · Strong 1600 · Expert 1800 | rating levels (ascending `min`), each with an optional one-line `meaning` shown on the dashboard's level scale |

## `topics`
Per track, the topics and their `frequencyWeight` (how often they show up in interviews). The overall rating is a
weighted average of topic ratings by `frequencyWeight × confidence`.

## `spacedRepetition`
| Key | Default | Meaning |
|---|---|---|
| `initialIntervals` | low 1 · mid 3 · high 7 days | first review interval by outcome band |
| `lowThreshold` / `highThreshold` | 0.5 / 0.75 | outcome bands |
| `reviewPassThreshold` | 0.6 | a review at or above this grows the interval (× ease); below resets it to 1 day and lowers ease |
| `initialEase` / `minEase` / `maxEase` | 2.0 / 1.3 / 2.5 | SM-2-style interval multiplier |
| `maxIntervalDays` | 60 | cap |
| `struggle` | outcomeBelow 0.7 · hintLevelAtLeast 2 · approachBelow 0.6 · independenceBelow 0.75 | **only problems you struggled with are reviewed**: an attempt counts as a struggle if any test failed, you took a hint at this level or higher (2 = the pattern was named), the tutor scored `approach` or `independence` below these, or the outcome is below `outcomeBelow`. Clean solves are not scheduled |
| `graduateAfterCleanReviews` | 1 | clean reviews in a row that take a problem out of the queue (a clean fresh re-solve also removes it) |

## `selection`
| Key | Default | Meaning |
|---|---|---|
| `maxReviewsPerSession` | 1 | due reviews served per session before new problems (`prep next --more-reviews` overrides) |
| `weakTopicMargin` | 50 | a topic is targeted when it is below the starting rating or this far below your average |
| `hardPromotionThreshold` | 1550 | suggest hards once a topic reaches this |
| `failOutcomeThreshold` / `consecutiveFailsToDrop` | 0.5 / 2 | suggest a few easies in a topic after 2 mediums in a row scored below 0.5 |

## `weaknesses`
`cleanDemonstrationsToResolve` (3): clean, unprompted demonstrations needed to resolve a weakness.

## `forecast` (completion date and active time)
| Key | Default | Meaning |
|---|---|---|
| `windowDays` | 28 | pace = work solved in the last 28 days (problems solved for the first time on the active sheet) |
| `minSpanDays` | 7 | a shorter history still counts as at least 7 days, so one busy day doesn't predict a sprint |
| `minSolves` | 3 | fewer solves than this in the window → "solve a few more to see a forecast" |
| `difficultyEffort` | easy 0.6 · medium 1 · hard 1.8 | relative work per problem; pace and the remaining sheet are measured in these units |
| `idleGapMin` | 20 | active time counts the gaps between activity events (editing, test runs, hints, tutor messages, the problem page in focus) up to this long; longer gaps are breaks |

The early–late range uses √n uncertainty on the number of solves in the window, so it narrows as you solve more.
Set a goal with `prep set --target-date 2027-02-28` (or on the dashboard); `--target-date none` clears it.

## `runner`
`perTestTimeoutMs` (2000): per-test-case timeout for Java solutions (catches infinite loops).

## `ports`
`web` (5173) and `api` (5175). The web dev server proxies `/api` to the API port. `PREP_API_PORT` overrides `api`.

## `tutor` (voice tutor)
| Key | Default | Meaning |
|---|---|---|
| `model` | `sonnet` | Claude model alias for the headless tutor (`null` = your Claude Code default) |
| `permissionMode` | `auto` | headless sessions can't show permission prompts: `auto` lets Claude Code's classifier decide, `dontAsk` allows only `allowedTools` |
| `allowedTools` | `npx prep`, Read, Glob, Grep, edits under `problems/` | always-allowed tools (Claude Code permission-rule syntax) |
| `tts` | `kokoro` | `kokoro` = local neural voice; `browser` = the browser's built-in voices only |
| `ttsDtype` | `fp32` | Kokoro precision. fp32 is fastest on desktop CPUs (~3× realtime); `q8` is smaller but slower |
| `claudeBin` | `claude` | path to the Claude Code executable (or set `PREP_CLAUDE_BIN`) |
| `freshConversationAfterHours` | 4 | the voice tutor starts a fresh Claude conversation after this many idle hours (`/prep-start` always does); the old transcript is archived in `data/tutor/archive/`. Your progress lives in the database, so nothing is lost |

Voice, speed and pause length are per-browser settings in the tutor panel (⚙), not in this file.

## `drill` (the Drill page)
| Key | Default | Meaning |
|---|---|---|
| `questions` | 5 | questions per drill on one weakness (3–10) |
| `mixedQuestions` | 8 | questions in an "all weaknesses" drill (3–15), spread over your open weaknesses, least recently drilled first; each weakness gets its own recorded score |
| `generationModel` | `null` | model that writes the questions from your weakness and its noted slips (`null` = your Claude Code default). A set takes ~20–60 s, so the next drill is prepared in the background |
| `gradingModel` | `haiku` | model that judges typed answers that don't match the expected answer exactly (a few seconds each) |

## `gamification` (streaks, quests, badges)
Optional; everything is derived from history, so changing these re-scores the past. Elo is not affected.
| Key | Default | Meaning |
|---|---|---|
| `streak.freezeEvery` / `maxFreezes` | 7 / 2 | a streak freeze is earned every 7 active days in a row (at most 2 banked); one is spent automatically on a missed day |
| `quests.daily` / `weekly` | 3 / 2 | quests per day (always includes "solve a problem") and per week (always includes "solve N", sized from your forecast) |
| `parMinutes` | easy 15, medium 30, hard 50 | active minutes for the "under par" quest; the Speedrunner badge is a medium in half of par |
| `topicMasterRating` | 1400 | topic rating for the Topic Master badge (with 5 solves in that topic) |

## `stt` (speech recognition in voice mode)
| Key | Default | Meaning |
|---|---|---|
| `engine` | `whisper` | `whisper` = local faster-whisper helper (`prep stt-setup` installs it; falls back to the browser if it isn't running); `browser` = Chrome/Edge's built-in recognition |
| `python` | `null` | interpreter for the helper; `null` = `data/stt/venv` if present, else `python` |
| `model` | `large-v3-turbo` | Whisper model used on an NVIDIA GPU (any faster-whisper name: `distil-large-v3`, `medium.en`, `small.en` …); downloaded to `data/models/whisper/` on first start |
| `device` | `auto` | `auto` tries CUDA, then the CPU with `cpuModel`; or force `cuda` / `cpu` |
| `computeType` | `auto` | CTranslate2 precision: auto = `int8_float16` on CUDA (≈2–3 GB VRAM for turbo), `int8` on CPU |
| `cpuModel` | `small.en` | model used when no GPU is usable (CPU large models are too slow for conversation) |
| `beamSize` | 5 | beam search width; 1 is faster, 5 is more accurate |
| `extraVocabulary` | `[]` | extra words to bias recognition toward. A programming glossary, the current problem and the identifiers in your `Solution.java` are always included |
| `vadThreshold` | 0.5 | Silero speech-detection probability that counts as speech; raise it in a noisy room |
| `minSpeechMs` | 250 | sounds shorter than this are ignored |
| `previewMs` | 1200 | while you talk, the audio so far is re-transcribed this often for the live caption (`0` = off) |

How long a pause ends your turn is the **Pause to send** slider in the tutor's voice settings.

## Environment variables
| Variable | Effect |
|---|---|
| `PREP_DB` | use a different database file (handy for experiments) |
| `PREP_ROOT` | repo root override |
| `PREP_API_PORT` | API port override |
| `PREP_CLAUDE_BIN` | path to the `claude` executable |
| `JAVA_HOME` | JDK used for `javac`/`java` |
