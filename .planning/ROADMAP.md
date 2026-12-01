# Roadmap: Psychology Explained

## Overview

Build a hands-off daily pipeline that turns an everyday-habit topic into an accurate, non-templated psychology short and publishes it to YouTube Shorts, Instagram Reels, and TikTok. The order is: prove a real captioned video renders on a free runner (while starting the platform-approval clocks), build the content/fact-check/variation engine into a full local dry run, automate it on GitHub Actions with YouTube going live, then add Instagram, TikTok, and long-run hardening.

## Phases

- [ ] **Phase 1: Foundation, Render Feasibility & Platform Unblocking** - A real voiced, captioned short renders on a free GitHub runner; platform approvals are in flight
- [ ] **Phase 2: Content Engine & Audio (Local Dry Run)** - Topic to fact-checked, varied, QA-passed pair of videos end to end locally without publishing
- [ ] **Phase 3: Orchestration & YouTube Publishing** - Daily scheduled, idempotent, alerting run that publishes to YouTube Shorts for real
- [ ] **Phase 4: Instagram, TikTok & Hardening** - Remaining platforms live, backlog self-replenishes, performance is logged

## Phase Details

### Phase 1: Foundation, Render Feasibility & Platform Unblocking

**Goal**: A real voiced, word-captioned 1080x1920 short renders on a free GitHub Actions runner, and all external lead-time platform items are started.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: RENDER-01, RENDER-02, RENDER-03, AUDIO-01, PUB-05
**Success Criteria** (what must be TRUE):

  1. From a hand-written JSON script fixture, the pipeline produces a 1080x1920 H.264 MP4 with edge-tts voiceover and word-by-word highlighted captions inside platform safe zones, which a human can watch and judge.
  2. Re-rendering the same props yields the same video (no unseeded randomness).
  3. A ~75s cut renders on a free GitHub Actions runner within time and memory limits, with the benchmark recorded.
  4. A live public test upload to YouTube from the production-mode Google project confirms the video is actually public and the OAuth consent screen is "In production" (refresh token survives beyond 7 days).
  5. The Meta app is configured and the TikTok audit is submitted, with their status recorded.

**Plans**: 7 plans
Plans:
**Wave 1**

- [ ] 01-01-PLAN.md — Walking skeleton part 1: package gate, pnpm monorepo with exact pins, failing E2E smoke, core schemas/props + TtsProvider/timing contracts
- [ ] 01-04-PLAN.md — Platform setup checklist + human account/app creation (Google OAuth in production, Meta app, TikTok app), status doc

**Wave 2** *(blocked on Wave 1 completion)*

- [ ] 01-07-PLAN.md — Walking skeleton part 2: EdgeTtsProvider + getTtsProvider, Remotion Short + renderShort, tts/render CLI, E2E smoke GREEN, voice/rate tune, 45s + 75s fixtures

**Wave 3** *(blocked on Wave 2 completion)*

- [ ] 01-02-PLAN.md — D-01 caption pages, D-02 icon/shape scenes, D-03 tokens, BRAND.md, determinism proof

**Wave 4** *(blocked on Wave 3 completion)*

- [ ] 01-03-PLAN.md — Public repo (name confirmed), CI + render-bench on ubuntu-24.04, benchmark + edge-tts runner verdict

**Wave 5** *(blocked on Wave 4 completion)*

- [ ] 01-05-PLAN.md — YouTube test publisher, token bootstrap to Secrets, live public upload from artifact + delete, TikTok audit, final status
- [ ] 01-06-PLAN.md — D-07 gate: record verdict; Kokoro + Whisper alignment only if edge-tts failed on runners

**UI hint**: yes

### Phase 2: Content Engine & Audio (Local Dry Run)

**Goal**: One command takes the next backlog topic to two QA-passed, fact-checked, visibly varied cuts plus metadata, without publishing.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: TOPIC-01, TOPIC-02, TOPIC-03, SCRIPT-01, SCRIPT-02, SCRIPT-03, SCRIPT-04, FACT-01, FACT-02, FACT-03, FACT-04, FACT-05, FACT-06, VAR-01, VAR-02, VAR-03, VAR-04, VAR-05, AUDIO-02, AUDIO-03, AUDIO-04, RENDER-04, META-01, OPS-08
**Success Criteria** (what must be TRUE):

  1. Running the dry-run command picks the next topic from a seeded 60+ topic backlog, never repeats a used slug or concept, and outputs a ~45s cut and a 61-75s cut with per-platform metadata (title under 100 chars, 3-5 hashtags, description with verified sources and series tag).
  2. A script citing a myth-denylist finding, an unverifiable study, or a medical claim is rejected or rewritten; if the capped rewrite loop is exhausted the run fails closed with no output cleared for publish.
  3. Consecutive dry-run videos visibly differ in archetype, scene components, layout, accent, pacing, and hook pattern, and a too-similar script is rejected by the similarity gate; some videos use a loopable ending.
  4. Voice and captions stay in sync (Whisper-validated), Kokoro takes over automatically when edge-tts fails, and a ducked CC0 music bed plays under narration.
  5. The QA gate blocks a deliberately broken video (wrong duration, missing audio, caption overflow, low contrast, off-loudness) and passes a good one.

**Plans**: TBD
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

**Plans**: TBD

### Phase 4: Instagram, TikTok & Hardening

**Goal**: The remaining two platforms publish daily with one distinct cut each, and the channel sustains itself with fresh topics and a performance log.
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: PUB-02, PUB-03, PUB-04, TOPIC-04, OPS-09
**Success Criteria** (what must be TRUE):

  1. The ~45s cut appears on Instagram Reels via the Graph API, and the long-lived token rotates without manual action.
  2. The 61-75s cut reaches TikTok via the configured mode (direct-post, inbox, or disabled), with inbox or manual fallback until the audit passes.
  3. Each platform receives exactly one cut per day, with no identical cross-posts or watermarks.
  4. A weekly job adds new deduped habit topics to the backlog without manual input.
  5. A CSV in the repo records views per video and per hook pattern.

**Plans**: TBD

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation, Render Feasibility & Platform Unblocking | 0/6 | Not started | - |
| 2. Content Engine & Audio (Local Dry Run) | 0/TBD | Not started | - |
| 3. Orchestration & YouTube Publishing | 0/TBD | Not started | - |
| 4. Instagram, TikTok & Hardening | 0/TBD | Not started | - |
