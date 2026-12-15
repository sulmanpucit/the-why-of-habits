# Dry-run runbook

## Purpose

`pipeline dry-run` takes one backlog topic all the way to a finished Short, without publishing:

- a variation plan
- a script
- adversarial fact-check gates
- voice
- music mix
- the neon render
- automated QA
- YouTube metadata

Phase 3 adds publishing on top of this. This command never uploads anything; the dry-run code has no publisher import.

## Prerequisites

- **Node 22** (`nvm use 22`) and `pnpm install`.
- **ffmpeg and ffprobe** on PATH.
- **The Python edge-tts venv** (`packages/audio/python/requirements.txt`), used for the voice fallback.
- **Keys** live in `~/.config/why-of-habits/` with mode 600, and are never stored in the repo. Load them inline for a single command:

  ```bash
  export ANTHROPIC_API_KEY="$(cat ~/.config/why-of-habits/anthropic_key)" FAL_KEY="$(cat ~/.config/why-of-habits/fal_key)"
  ```

  In CI the same names come from GitHub Secrets.

## Commands

| Command | What it does |
|---|---|
| `pnpm run pipeline dry-run [flags]` | Full run for the next topic, or for `--topic` |
| `pnpm run pipeline topic-next` | Shows which topic the next run would take |
| `pnpm run pipeline script --topic <slug> --out <dir>` | Writer and format lint only (live LLM) |
| `pnpm run pipeline mix --dir <dir> --out-dir <dir> [--track id]` | Mixes narration with a music track |
| `pnpm run pipeline qa --run-dir <dir>` | Re-runs the 10 QA checks on a finished run |
| `pnpm run smoke:dry-run` | Offline end-to-end smoke test (no network, fake LLM) |

## Flags (`dry-run`)

| Flag | Default | Meaning |
|---|---|---|
| `--topic <slug>` | next queued | Forces a topic |
| `--date YYYY-MM-DD` | today | Run date; also part of the variation seed |
| `--seed <s>` | `<date>:<slug>` | Overrides the variation seed |
| `--record` | off | Writes the outcome to the state dir (history, topic status, failedAttempts) |
| `--offline` | off | Fake LLM and no network; output is never `cleared` for publishing |
| `--state-dir <dir>` | `data` | Where topics.json, history.json and citation-cache.json are read and written. Use a copy for experiments. |
| `--out-root <dir>` | `out/dry-run` | Parent folder for run directories |
| `--reuse <runId>` | none | Reuses that run's `script.llm.json` as attempt 1 |
| `--concurrency N` | 2 | Remotion render concurrency (2 on the free runner) |

## Exit codes

| Code | Name | Meaning |
|---|---|---|
| 0 | ok | Cleared: every gate and all 10 QA checks passed |
| 10 | factcheck | Script or fact gates failed closed (reject, or exhausted after 5 attempts) |
| 11 | similarity | Variation or similarity gate exhausted: too close to recent videos, or off-plan visuals |
| 12 | qa | The rendered video failed QA (format, duration, loudness, captions, beat length, contrast, frame 0, integrity) |
| 13 | voices | No usable voice (fal ElevenLabs and the edge-tts fallback both failed) |
| 14 | config | Missing key or config, or the LLM was unusable on every attempt (refusal, truncation) |
| 15 | noTopic | No queued topic to run |

## Failure semantics

- **Hard reject:** an asserted myth, a fabricated source, or medical wording marks the topic `rejected` when `--record` is set. It is never retried automatically.
- **Exhausted** (5 writer attempts without a clean pass): the topic stays `queued` and `failedAttempts` increases. Nothing is rendered and no voice is paid for.
- **Every failure writes `summary.md`.** It starts with a `## Fact-check failed closed` block when the script gates failed, followed by the full gate log.

## Script loop

The writer is **Claude Sonnet 5.5**, as decided by the owner on 2026-12-07. Haiku could not satisfy every rule within the cap.

Each run gets up to **5 attempts**:

1. **Gate order:** lint (format, D-17 structure, hedging, care) → variation (plan, visual types) → similarity → citations (Crossref and OpenAlex) → the Sonnet adversarial checker.
2. **Cheap gates report together:** after a failure the remaining cheap gates still run, so one rewrite can fix every mechanical issue. The paid checker runs only on a script that passes all of them.
3. **Rewrites revise:** a rewrite receives its previous draft and revises it; it does not start over.
4. **Mapping slips:** extra visuals are trimmed automatically. A visual shortfall gets one repair call that does not count as an attempt.
5. **Checker policy** (owner decision 2026-12-07/08):
   - Serious issues always block: unsupported claims, source mismatch, overclaim, causal leap, myth, fabricated source, medical or advice wording.
   - Wording-only notes (hedge phrasing, payoff wording, spelling) block until the final attempt. On the final attempt, if nothing serious remains, the script passes and the notes are saved in `factcheck.json` (`accepted`) for owner review.
   - The checker accepts a study-to-habit link when it is clearly framed as an inference ("psychologists think… may").

## Artifacts per run directory

| File | Contents |
|---|---|
| `plan.json` | Variation plan: archetype, hook pattern, layout, accent, hook beat, beat shortlist, music track |
| `script.llm.json`, `script.json` | Writer output and the mapped script |
| `factcheck.json` | Every checker review (model, verdict, claims, issues, accepted notes) |
| `narration.mp3`, `words.json`, `words.tts.json`, `sync.json` | Voice, word timings and the sync report |
| `mix.m4a`, `mix.json` | Voice plus music, with loudness figures |
| `props.json`, `video.mp4` | Render props and the final 1080x1920 h264/aac Short |
| `qa.json` | The 10 QA checks |
| `metadata.json` | Title, description (sources, series, disclaimer) and hashtags |
| `run.json`, `summary.md` | Run record (gate log, stage timings) and a human-readable summary |

## `cleared`

`run.json.cleared` is true only when the script passed every gate, the voice and mix are OK, and QA passed.

**Phase 3 must publish only when `cleared === true && offline === false`.** An offline run is never publishable.

## Voice fallback (D-06, D-07)

- The primary voice is ElevenLabs "Brian" via fal.ai (`FAL_KEY`).
- If fal fails, edge-tts `en-GB-RyanNeural` at +12% takes over automatically.
- The voice used is recorded in `run.json.voice` and `provider`, and QA `integrity` names it.

## Music pack

- The pack is 15 CC0 tracks, listed in `assets/music/licenses.json`; see `docs/MUSIC.md`.
- The plan picks a track by seed.
- Set `"blocked": true` on a track that receives a Content ID claim, and it will never be picked again.

## Prompt-tuning rule

When live runs fail on prompt adherence:

- **May change:** only the wording in `packages/content/src/prompts.ts`, `guides.ts` and the checker prompt.
- **Must not change:** lint, gate thresholds and schemas. Changes to those are owner decisions and are recorded here.
- **Before every live run:** `pnpm vitest run` must pass.

## Live evidence (2026-12-08)

Live runs used a temporary state copy (`out/live-demo/state`); `data/` was unchanged (`git diff --exit-code data/` exits 0). The API key appears nowhere in the output (`grep -rc sk-ant- out/live-demo` totals 0).

### Plans and results

| Run | Topic | Attempts | Archetype | Hook pattern | Layout | Accent | Hook beat | Music |
|---|---|---|---|---|---|---|---|---|
| 2026-12-05-hate-asking-for-help-8 | Why do people hate asking for help? | 3 | because-reasons | nobody-tells-you | right-third | #FF4FD8 | icon-pulse | holizna-tranquil-mindscape |
| 2026-12-06-why-people-ghost | Why do people ghost instead of saying goodbye? | 4 | countdown | contradiction | left-third | #B8FF5C | transform | loyaltyfreak-traveling-in-your-mind |
| 2026-12-08-baby-voice-for-dogs | Why do we use a baby voice with dogs? | 2 | myth-flip | confession | center-hero | #FF4FD8 | crossed-out | komiku-chill-out-theme |

### Audio, QA and timing

| Run | Voice | LUFS / TP | Sync | QA | Beats (longest) | Stage times |
|---|---|---|---|---|---|---|
| asking-for-help | Brian via elevenlabs-fal | -14.1 / -1.9 | ok, 14 snapped | pass | 15 (4621 ms) | script 104 s, audio 20 s, render 337 s |
| ghost | Brian via elevenlabs-fal | -14.3 / -1.7 | ok, 15 snapped | pass | 15 (5114 ms) | script 104 s, audio 35 s, render 369 s |
| baby-voice | Brian via elevenlabs-fal | -14.1 / -1.8 | ok, 15 snapped | pass | 16 (5496 ms) | script 93 s, audio 21 s, render 362 s |

### Beat sequences (all differ)

- **asking-for-help:** icon-pulse, object-action, eye, people-group, kinetic-word, transform, progress-bar, kinetic-word, crossed-out, object-action, eye, closing-ring, people-group, crossed-out, icon-pulse
- **ghost:** transform, kinetic-word, notification-badge, chain-reaction, toggle-switch, timeline, kinetic-word, transform, toggle-switch, closing-ring, timeline, kinetic-word, chain-reaction, closing-ring, transform
- **baby-voice:** crossed-out, icon-pulse, eye, object-action, icon-pulse, object-action, copy-pair, progress-bar, crossed-out, grid-fill, eye, people-group, chain-reaction, icon-pulse, object-action, crossed-out

### Metadata

Each video's title is under 100 characters and it has 4 hashtags: `#Shorts`, the series tag, `#Psychology` and a concept tag. The description includes `Series:`, `General psychology, not medical advice.` and at least one `https://doi.org/` source.

### ROADMAP criteria

| Criterion | Result |
|---|---|
| 1. Metadata | Title, hashtags, sources and series tag present on all three |
| 2. Fact gates | `factLoop` and `factGates` tests pass (12/12) |
| 3. Variation | All three plans differ on every axis |
| 4. Audio | Voice recorded, sync ok, track present |
| 5. QA | `pipeline qa --run-dir` exits 0 on the ghost run, and exits 12 on a copy whose video was replaced with a 10 s black lavfi clip |

### Topics that failed closed and stay queued

These topics' sources do not study the habit itself, so they need re-sourcing:

- `talk-to-pets-like-people`
- `pushing-your-chair-in`: littering and disorder studies only
- `never-post-photos`

### Fixes made during the live runs

- LLM calls now stream, with higher token ceilings.
- Truncated JSON is retried instead of crashing the run.
- Rewrites revise the previous draft.
- The checker sees author names.
- The checker no longer fights the D-17 opener, twist or loop ending.
- "disorder" is banned on the writer side.
- Cheap-gate issues are reported together.
- Sentence units are capped at 12 words (14 words ran 5.6 s).
- Hashtags use whole words.

## Daily operations (Phase 3)

### Workflows and times

| Workflow | Time (UTC) | Role |
|---|---|---|
| `daily.yml` | 06:17 primary | Preflight, render, publish, sweep |
| `daily.yml` | 10:43 backup | Only acts if today has no completed manifest |
| `verify.yml` | 23:31 | Checks the release is public (oEmbed + API `privacyStatus`) |

Videos release at the 23:00 UTC slot via `publishAt` (D-01). Schedules can start late under load.

Jobs in `daily.yml`: **preflight** (token check first, slot decision), **render** (up to 3-topic rollover), **publish** (live mode only, environment-gated), **sweep** (expires stale approvals, resets cancelled pendings).

### Modes and the review gate

Repo variables:

- `PUBLISH_MODE` is `dry` or `live`. In `dry` the publish job is skipped and nothing is uploaded.
- `REVIEW_GATE` is `on` or `off`. `off` is the post-ramp default and is switched only by the owner (D-12). With `on`, the publish job uses the `youtube-review` environment; with `off` it uses `youtube-auto`.

```bash
gh variable set PUBLISH_MODE --body live --repo sulmanpucit/the-why-of-habits
gh variable set PUBLISH_MODE --body dry --repo sulmanpucit/the-why-of-habits
gh variable set REVIEW_GATE --body on --repo sulmanpucit/the-why-of-habits
gh variable set REVIEW_GATE --body off --repo sulmanpucit/the-why-of-habits
```

### Approving a video

1. Email from GitHub: a deployment is waiting for review.
2. Open the Actions run and download the `daily-<date>` artifact; watch `video.mp4`.
3. Review deployments -> `youtube-review` -> Approve.

**Via Telegram.** When a topic clears, the render job sends the video to your Telegram chat with a "Review & approve" button (live mode with `REVIEW_GATE=on`). Tap it to open the GitHub run page, then Review deployments -> `youtube-review` -> Approve. Videos over 50 MB, or a failed upload, arrive as a text message with the same button. Dry runs say "nothing will publish" and the button reads "View run". A failed or exhausted day sends a short alert with the job, reason and run link, and `verify.yml` sends the `youtube.com/shorts/<id>` link once the release is verified public. Notifications are a silent no-op if either secret is missing, and a Telegram failure never fails a job.

A late approval goes to the next free 23:00 UTC slot. Approvals expire after 3 days and the topic returns to the queue (D-10).

**Reject** in Review deployments is a silent owner decision, not a failure: no issue and no healthchecks `/fail`. The day's manifest becomes `approval-rejected`, the backup cron does not re-request approval that day, and the topic returns to the queue.

If approvals sit for 2+ days, the `yt-publish` concurrency group (one pending publish at a time) can cancel the older pending publish when a newer one queues. The sweep job on the following day resets that day's `rendered` manifest to `expired` (same path as the 3-day expiry, topic back to queue), so nothing stays blocked. Approve or reject daily during the gated ramp to avoid this.

Known caveat: while an approval is pending, the next day's variation gates cannot see that video.

### Telegram setup (owner)

Notification channels: GitHub issues, healthchecks.io (`HC_PING_URL`) and Telegram (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`).

1. In Telegram open @BotFather, send `/newbot`, pick a name and username, and copy the token.
2. Run `gh secret set TELEGRAM_BOT_TOKEN --repo sulmanpucit/the-why-of-habits` and paste the token.
3. Open the new bot in Telegram and send it any message.
4. Locally run `curl -s "https://api.telegram.org/bot$TOKEN/getUpdates"` and read `result[0].message.chat.id` (do not paste the token anywhere else).
5. Run `gh secret set TELEGRAM_CHAT_ID --repo sulmanpucit/the-why-of-habits` and paste the chat id.

With either secret missing, notifications are a silent no-op.

### State branch layout

The `state` branch holds `topics.json`, `history.json`, `ops.json`, `runs/<date>/manifest.json` and `ledger/<date>.json`. No media. `data/` on main is only the test and local seed.

### Exit codes (Phase 3 additions)

| Code | Name | Meaning |
|---|---|---|
| 16 | tokenDead | YouTube refresh token rejected |
| 17 | publishFailed | Upload or schedule failed |
| 18 | verifyFailed | The release is not public as expected |
| 19 | statePush | Pushing to the state branch failed |

### Alerts

Issue labels: `pipeline-failure`, `token-dead`, `token-reminder`, `low-backlog`, `verify-failed`. Healthy days are silent (D-16); healthchecks.io emails if no ping arrives within about 26 h.

### Recovery

- Schedule disabled: `gh workflow enable daily.yml`.
- Token dead: `pnpm run pipeline yt-oauth-bootstrap`, then `gh secret set YT_REFRESH_TOKEN`, then update `tokenMintedAt` in `ops.json` on the state branch.
- Unpark a topic: reset `failedAttempts` in `topics.json` on the state branch.
- Cancel a pending publish: cancel the run in Actions; the topic stays queued.

### Go-live ramp (D-11)

1. Stage 1: `PUBLISH_MODE=dry`, 3 consecutive scheduled days green.
2. Stage 2: `gh variable set PUBLISH_MODE --body live` with `REVIEW_GATE=on` for about 7 videos.
3. Stage 3: after about 7 good videos, `gh variable set REVIEW_GATE --body off`.

### Legacy workflows

`yt-token-check.yml` is superseded by the preflight job (manual use only). `yt-test-upload.yml` is a test tool that deletes its own upload and must never be wired into the live path.
