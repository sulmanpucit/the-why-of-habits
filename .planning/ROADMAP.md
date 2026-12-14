# Roadmap: Psychology Explained

## Overview

Build a hands-off daily pipeline that turns an everyday-habit topic into an accurate, non-templated psychology short and publishes it to YouTube Shorts (scope narrowed 2026-12-01: Instagram and TikTok dropped). The order is: prove a real captioned video renders on a free runner (while starting the platform-approval clocks), build the content/fact-check/variation engine into a full local dry run, automate it on GitHub Actions with YouTube going live, then long-run hardening.

## Phases

- [x] **Phase 1: Foundation, Render Feasibility & Platform Unblocking** - A real voiced, captioned short renders on a free GitHub runner; platform approvals are in flight (completed 2026-12-02)
- [x] **Phase 2: Content Engine & Audio (Local Dry Run)** - Topic to fact-checked, varied, QA-passed pair of videos end to end locally without publishing (completed 2026-12-08)
- [ ] **Phase 3: Orchestration & YouTube Publishing** - Daily scheduled, idempotent, alerting run that publishes to YouTube Shorts for real
- [ ] **Phase 4: Hardening & Growth** - Backlog self-replenishes, performance is logged

## Phase Details

### Phase 1: Foundation, Render Feasibility & Platform Unblocking

**Goal**: A real voiced, word-captioned 1080x1920 short renders on a free GitHub Actions runner, and YouTube publishing access is unblocked.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: RENDER-01, RENDER-02, RENDER-03, AUDIO-01, PUB-05
**Success Criteria** (what must be TRUE):

  1. From a hand-written JSON script fixture, the pipeline produces a 1080x1920 H.264 MP4 with edge-tts voiceover and word-by-word highlighted captions inside platform safe zones, which a human can watch and judge.
  2. Re-rendering the same props yields the same video (no unseeded randomness).
  3. A ~75s cut renders on a free GitHub Actions runner within time and memory limits, with the benchmark recorded.
  4. A live public test upload to YouTube from the production-mode Google project confirms the video is actually public and the OAuth consent screen is "In production" (refresh token survives beyond 7 days).

**Plans**: 7 plans
Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Walking skeleton part 1: package gate, pnpm monorepo with exact pins, failing E2E smoke, core schemas/props + TtsProvider/timing contracts
- [x] 01-04-PLAN.md — Platform setup checklist + YouTube channel / Google OAuth in production (Instagram/TikTok/Meta dropped 2026-12-01), status doc

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-07-PLAN.md — Walking skeleton part 2: EdgeTtsProvider + getTtsProvider, Remotion Short + renderShort, tts/render CLI, E2E smoke GREEN, voice/rate tune, 45s + 75s fixtures

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-02-PLAN.md — D-01 caption pages, D-02 icon/shape scenes, D-03 tokens, BRAND.md, determinism proof

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 01-03-PLAN.md — Public repo (name confirmed), CI + render-bench on ubuntu-24.04, benchmark + edge-tts runner verdict

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 01-05-PLAN.md — YouTube test publisher, token bootstrap to Secrets, live public upload from artifact + delete, final status (TikTok audit dropped)
- [x] 01-06-PLAN.md — D-07 gate: record verdict; Kokoro + Whisper alignment only if edge-tts failed on runners

**UI hint**: yes

### Phase 2: Content Engine & Audio (Local Dry Run)

**Goal**: One command takes the next backlog topic to a QA-passed, fact-checked, visibly varied Shorts cut plus metadata, without publishing.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: TOPIC-01, TOPIC-02, TOPIC-03, SCRIPT-01, SCRIPT-02, SCRIPT-03, SCRIPT-04, FACT-01, FACT-02, FACT-03, FACT-04, FACT-05, FACT-06, VAR-01, VAR-02, VAR-03, VAR-04, VAR-05, AUDIO-02, AUDIO-03, AUDIO-04, RENDER-04, META-01, OPS-08
**Success Criteria** (what must be TRUE):

  1. Running the dry-run command picks the next topic from a seeded 60+ topic backlog, never repeats a used slug or concept, and outputs a ~45s Shorts cut with YouTube metadata (title under 100 chars, 3-5 hashtags, description with verified sources and series tag).
  2. A script citing a myth-denylist finding, an unverifiable study, or a medical claim is rejected or rewritten; if the capped rewrite loop is exhausted the run fails closed with no output cleared for publish.
  3. Consecutive dry-run videos visibly differ in archetype, beat-type mix and order (neon motion beats), layout, accent, pacing, and hook pattern, and a too-similar script is rejected by the similarity gate; some videos use a loopable ending.
  4. Voice and captions stay in sync (timings validated and snapped to the audio with silencedetect), edge Ryan takes over automatically when fal/ElevenLabs Brian fails, and a ducked CC0 music bed plays under narration.
  5. The QA gate blocks a deliberately broken video (wrong duration, missing audio, caption overflow, low contrast, off-loudness) and passes a good one.

**Plans**: 16 plans
Plans:
**Wave 1**

- [x] 02-01-PLAN.md — RED dry-run acceptance test + offline fixtures, all Phase 2 deps pinned once, shared @pe/core contracts (plan, LLM schemas, topic/history/run/QA/music, text utils)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — Seed the approved 81-topic backlog, state store, next-topic selection with exact + semantic dedupe, `topic-next` (TOPIC-01..03)
- [x] 02-03-PLAN.md — silencedetect timing snap + sync validator, CC0 manifest/picker, generated bed, ducked two-pass -14 LUFS mix, `mix` command, AUDIO-02/03 rewording
- [x] 02-04-PLAN.md — Clay 3D kit: ThreeCanvas stage, pill people, 2 sets, seeded camera rigs, 4 contrast-safe palettes with scrims, swangle everywhere, determinism — superseded by neon (kept as history; D-01 revised 2026-12-03)
- [x] 02-05-PLAN.md — Content engine: Haiku structured script, prompts/guides, mapping, base lint, capped gate loop, deterministic YouTube metadata, `script` command

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02-06-PLAN.md — Dry-run orchestrator + `dry-run` command (offline, --record, exit codes, voice/fallback record); acceptance test and offline smoke GREEN
- [x] 02-07-PLAN.md — Neon beat library 1/3: 16 parameterised beat types as zod contracts, fixed neon tokens, sentence-to-beat splitter, word-timed props.beats, script schema with a beat per sentence (mapScript/prompt/lint)
- [x] 02-08-PLAN.md — CC0 curious lo-fi music pack: shortlist, owner downloads (one at a time), hashed licence manifest, Content ID note

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 02-09-PLAN.md — Deterministic fact gates: myth denylist with debunk mode, hedging/banned/citation/care lint, Crossref + OpenAlex + S2 with seeded cache
- [x] 02-11-PLAN.md — Seeded variation engine with history windows, hook library + hook beat, beat-type shortlist, loop endings, similarity gate (narration + beat sequence), consecutive-run proof
- [x] 02-14-PLAN.md — ANTHROPIC_API_KEY checkpoint (R-7) + one live Haiku `script` smoke (incl. neon beat visuals), prompt-only tuning
- [x] 02-15-PLAN.md — Neon beat library 2/3: Remotion renderer (ported spike prims, 16 beat components, BeatFrame, neon background, Space Grotesk captions), Short routes beats, clay path retired, gallery stills

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 02-10-PLAN.md — QA gate (10 checks on the final MP4 incl. one beat per sentence and no beat over ~5 s, measureText overflow, neon contrast, loudness), negative fixtures, `qa` command, ffmpeg in CI
- [x] 02-12-PLAN.md — Adversarial Sonnet checker with deterministic overrides, fail-closed alerting, verified-only sources in descriptions, FACT-01/CLAUDE.md/PROJECT.md rewording (FACT-01/05/06)
- [x] 02-16-PLAN.md — Neon beat library 3/3: neon45 (spike reproduction) and neon75 (worst case) fixtures, framemd5 determinism, CI runner gate for the 75 s neon worst case (D-05, scripted verdict)

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 02-13-PLAN.md — 3 consecutive live dry runs, final neon75 runner re-benchmark, runbook, owner review pack

**UI hint**: yes

### Phase 3: Orchestration & YouTube Publishing

**Goal**: The pipeline runs itself daily on GitHub Actions, never double-posts, tells the owner when something breaks, and publishes the short cut to YouTube Shorts.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: PUB-01, OPS-01, OPS-02, OPS-03, OPS-04, OPS-05, OPS-06, OPS-07
**Success Criteria** (what must be TRUE):

  1. A scheduled daily run (with backup cron and a concurrency group) publishes the ~45s cut to YouTube Shorts, and the pipeline asserts the video is actually public.
  2. Topic history, manifest, and publish ledger persist on the `state` branch with no MP4s committed; re-running a completed or half-failed day never double-posts.
  3. A forced failure opens or updates a single GitHub issue with a log link, and retries are bounded.
  4. Token health is checked each run with alerts before expiry, and an external dead-man's switch alerts if the daily run stops happening.
  5. Turning on the review-gate switch pauses publishing until approval; several consecutive dry runs precede the go-live.

**Plans**: 10 plans
Plans:
**Wave 1**

- [x] 03-01-PLAN.md — Daily rollover loop (local): Phase 3 contracts, deferred success recording, run manifest, up to 3 topics (D-05), usable-backlog count
- [x] 03-02-PLAN.md — Owner setup: healthchecks.io account, daily check (1 day + 2 h grace), HC_PING_URL secret (one step at a time)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-03-PLAN.md — `state` branch: CAS writer (no force-push, media/secret guard), seed with D-08 parking pushed to origin, daily --state-push

**Wave 3** *(blocked on Wave 2 completion)*

- [ ] 03-04-PLAN.md — daily.yml on schedule (06:17 + 10:43 backup) in dry mode: token preflight first (exit 16), backup-cron decision, render job + 5-day artifact
- [ ] 03-05-PLAN.md — Idempotent `publish`: private + publishAt 23:00 UTC slot, synthetic-media disclosure, acceptance assert, ledger + attempting marker + reconcile

**Wave 4** *(blocked on Wave 3 completion)*

- [ ] 03-06-PLAN.md — Alerts: single labelled issue + HC /fail, HC success ping, token-dead / 150-day reminder / low-backlog issues, silent healthy runs

**Wave 5** *(blocked on Wave 4 completion)*

- [ ] 03-07-PLAN.md — Gated publish job (REVIEW_GATE -> youtube-review / youtube-auto), backup publish-only from artifact, 3-day approval sweeper
- [ ] 03-08-PLAN.md — 23:31 UTC verify workflow: API privacyStatus + oEmbed, ledger verified-public, verify-failed alert

**Wave 6** *(blocked on Wave 5 completion)*

- [ ] 03-09-PLAN.md — Go-live wiring: push, environments + ramp variables via gh, owner runbook, first dispatched dry run on Actions

**Wave 7** *(blocked on Wave 6 completion)*

- [ ] 03-10-PLAN.md — Ramp: 3 consecutive scheduled dry days, switch live with gate on, first approved Short verified public

### Phase 4: Hardening & Growth

**Goal**: The channel sustains itself with fresh topics and a performance log.
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: TOPIC-04, OPS-09
**Success Criteria** (what must be TRUE):

  1. A weekly job adds new deduped habit topics to the backlog without manual input.
  2. A CSV in the repo records views per video and per hook pattern.

**Plans**: TBD

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation, Render Feasibility & Platform Unblocking | 7/7 | Complete   | 2026-12-02 |
| 2. Content Engine & Audio (Local Dry Run) | 16/16 | Complete    | 2026-12-08 |
| 3. Orchestration & YouTube Publishing | 3/10 | In Progress|  |
| 4. Hardening & Growth | 0/TBD | Not started | - |
