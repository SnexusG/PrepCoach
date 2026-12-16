# Configuration — `prep.config.json`

Every tuning constant lives in `prep.config.json` at the repo root. It is validated on load (the CLI and server
refuse to start with a clear message if something is inconsistent). Restart `npm run dev` after editing.

Changing rating constants affects **future** attempts only; past rating changes are stored per attempt. To re-score
the whole history with the new constants, run `npx prep backup` and then `npx prep rescore`.

## `rating`
| Key | Default | Meaning |
|---|---|---|
| `initial` | 1200 | starting rating for every topic |
| `difficultyRatings` | easy 1100 · medium 1400 · hard 1700 | the "opponent" rating of a problem (a problem can override it via `prep tag --rating`). Outcome 0.5 against a problem means you play at its level |
| `priorAttempts` | 3 | a topic rating is the rating whose expected scores (`1/(1+10^((problem − R)/400))`) match your outcomes in that topic, starting from this many phantom attempts scoring 0.5 against `initial`. Lower = faster, jumpier ratings |
| `recencyHalfLife` | 10 | an attempt's weight in its topic rating halves every this many newer attempts in the topic, so improvement shows |
| `secondaryTopicWeight` | 0.5 | weight of an attempt in its secondary topics' ratings |
| `reviewWeight` | 0.5 | rating weight of a review attempt |
| `rubricWeights` | correctness 0.25, timeOptimality 0.12, spaceOptimality 0.08, approach 0.15, codeQuality 0.1, communication 0.1, independence 0.2 | outcome = weighted rubric; **must sum to 1** |
| `partialCorrectnessFactor` | 0.7 | correctness credit when some (not all) tests pass is `passed/total × 0.7` |
| `nonOptimalCaps` | time 0.5 · space 0.65 | a correct solution that isn't optimal is capped: at most 0.5 when its time complexity is worse than the best known, 0.65 when time is optimal but space isn't. It's also scheduled for review |
| `failedTestsCap` | 0.5 | when any test fails, the outcome is capped at `0.5 × passed/total`, so code that doesn't work can't score like a solve. The lowest of this, the hint cap and the steering cap applies |
| `abandonOutcome` | 0 | outcome an abandoned attempt scores in the topic rating: 0 = a full loss against the problem; the problem still stays unsolved and gets no review |
| `hintCaps` | 1, 0.85, 0.7, 0.5, 0.25 | max outcome after hint level 0–4 (non-increasing, 5 entries) |
| `hintNames` | none, nudge, pattern, approach, full solution | display names of hint levels |
| `steeringCapFloor` | 0.2 | caps the outcome when the tutor steered you to the solution without formal hints: max outcome = `0.2 + 0.8 × independence` (tutor-scored), so heavy steering (0.5) caps at 0.6, between a pattern hint (0.7) and an approach hint (0.5). The lower of this and the hint cap applies |
| `confidence.lowAttempts` / `fullAttempts` / `minWeight` | 3 / 10 / 0.1 | topics with < 3 attempts are flagged low-confidence; confidence ramps from 0.1 to 1 at 10 attempts (shown on the dashboard) |
| `labels` | Beginner 0 · Developing 1200 · Interview-ready 1400 · Strong 1600 · Expert 1800 | rating levels (ascending `min`), each with an optional one-line `meaning` shown on the dashboard's level scale |

## `topics`
Per track, the topics and their `frequencyWeight` (how often they show up in interviews). The overall rating is the
average of topic ratings weighted by `frequencyWeight`. Topics you haven't tried count at `initial`, so the overall
rating measures readiness across the whole track, not only the topics you've practised.

## `spacedRepetition`
| Key | Default | Meaning |
|---|---|---|
| `initialIntervals` | low 1 · mid 3 · high 7 days | first review interval by outcome band |
| `lowThreshold` / `highThreshold` | 0.5 / 0.75 | outcome bands |
| `reviewPassThreshold` | 0.6 | a review at or above this grows the interval (× ease); below resets it to 1 day and lowers ease |
| `initialEase` / `minEase` / `maxEase` | 2.0 / 1.3 / 2.5 | SM-2-style interval multiplier |
| `maxIntervalDays` | 60 | cap |
| `struggle` | outcomeBelow 0.7 · hintLevelAtLeast 2 · approachBelow 0.6 · independenceBelow 0.75 | **only problems you struggled with are reviewed**: an attempt counts as a struggle if any test failed, you took a hint at this level or higher (2 = the pattern was named), the tutor scored `approach` or `independence` below these, the solution was not optimal in time or space, or the outcome is below `outcomeBelow`. Clean solves are not scheduled |
| `graduateAfterCleanReviews` | 1 | clean reviews in a row that take a problem out of the queue (a clean fresh re-solve also removes it) |

## `selection`
| Key | Default | Meaning |
|---|---|---|
| `stretch` | 100 | in the chosen topic, serve the problem rated closest to the topic rating + 100: easies while a topic is below ~1250, mediums around 1250–1550, hards above (a stretch you can usually win) |
| `interleave` | 2 | don't serve the topic of either of the last 2 attempts while another topic has problems left, so practice is mixed as in a real interview |

Problems come from the whole catalog (every imported sheet), not one sheet. After due reviews, the topic with the
most readiness to gain is served: `frequencyWeight × (top level − topic rating)`, so frequent, weak and untested
topics come first. `prep next --sheet <id>` sticks to one collection; `--topic` / `--difficulty` override the pick.

## `weaknesses`
`cleanDemonstrationsToResolve` (3): clean, unprompted demonstrations needed to resolve a weakness.

## `forecast` (readiness date and active time)
| Key | Default | Meaning |
|---|---|---|
| `windowDays` | 28 | pace (problems a week) and overall rating gained per problem are measured over the last 28 days |
| `minSpanDays` | 7 | a shorter history still counts as at least 7 days, so one busy day doesn't predict a sprint |
| `minAttempts` | 3 | fewer finished attempts than this in total → "a few more problems to see a forecast" |
| `idleGapMin` | 20 | active time counts the gaps between activity events (editing, test runs, hints, tutor messages, the problem page in focus) up to this long; longer gaps are breaks |

The forecast projects when the overall rating reaches the next level: points to go ÷ rating gained per problem =
problems needed; ÷ problems a week = the date. The early–late range uses √n uncertainty on the number of attempts
in the window, so it narrows as you practise. Set a goal with `prep set --target-date 2027-02-28` (or on the
dashboard) to see the problems a week it takes; `--target-date none` clears it.

## `runner`
`perTestTimeoutMs` (2000): per-test-case timeout for Java solutions (catches infinite loops).

## `ports`
`web` (5173) and `api` (5175). The web dev server proxies `/api` to the API port. `PREP_API_PORT` overrides `api`.
`share` (5180): the read-only link for people on your local network (the nav bar's Share button). It is opened only
while sharing is on, on all network interfaces. `PREP_SHARE_PORT` overrides it.

## `tutor` (voice tutor)
| Key | Default | Meaning |
|---|---|---|
| `model` | `sonnet` | Claude model alias for the headless tutor (`null` = your Claude Code default) |
| `permissionMode` | `auto` | headless sessions can't show permission prompts: `auto` lets Claude Code's classifier decide, `dontAsk` allows only `allowedTools` |
| `allowedTools` | `npx prep`, Read, Glob, Grep, edits under `problems/` | always-allowed tools (Claude Code permission-rule syntax) |
| `tools` | Bash, Read, Glob, Grep, Edit, Write | the only built-in tools the tutor has (`--tools`). It also runs without your MCP servers and user-level settings/plugins (`--strict-mcp-config --setting-sources project,local`): every tool definition is re-sent with each request, so this halves the tutor's per-request prompt |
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
Optional; everything is derived from history, so changing these re-scores the past. The rating is not affected.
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
