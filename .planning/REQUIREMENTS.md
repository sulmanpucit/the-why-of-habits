# Requirements: Psychology Explained

**Defined:** 2026-11-30
**Core Value:** Every day, without human involvement, a scientifically accurate, non-templated psychology short is rendered and published — accurate and original enough that platforms keep it monetizable.

## v1 Requirements

### Topics

- [x] **TOPIC-01**: Pipeline selects the next topic from a seeded backlog (60+ everyday-habit topics) stored in the repo, with status queued/used/rejected
- [x] **TOPIC-02**: Pipeline rejects a topic whose slug or underlying psychological concept was already used (exact + semantic dedupe)
- [x] **TOPIC-03**: Topics carry a series tag (e.g. "Habits at work", "Body language") that appears in metadata
- [ ] **TOPIC-04**: A weekly job proposes new habit topics via Claude Haiku, deduped against history, and adds them to the backlog

### Script

- [x] **SCRIPT-01**: Pipeline generates a structured JSON script (hook, habit, concept, payoff; per-scene narration) via the writer model constant (`claude-sonnet-5-5` since owner decision 2026-12-07; was `claude-haiku-5-5`)
- [x] **SCRIPT-02**: Each topic yields one ~45s Shorts script (hard cap 60s) that delivers the full hook → habit → concept → payoff arc
- [x] **SCRIPT-03**: The hook delivers text and voice at frame 0 and its promise is paid off in the script
- [x] **SCRIPT-04**: Scripts contain no medical/diagnostic claims or therapy advice (guardrail + check)

### Fact-check

- [x] **FACT-01**: A separate adversarial Claude call (default claude-sonnet-5-5, a separate call from the writer, with its own hostile prompt and only the verified source records; model is a config constant) verifies every claim against the verified sources and returns pass/rewrite/reject
- [x] **FACT-02**: Scripts invoking known debunked/contested findings (myth denylist: power posing, ego depletion, Stanford prison experiment, learning styles, 10% brain, etc.) are rejected or reframed
- [x] **FACT-03**: Named studies are verified to exist via Crossref or Semantic Scholar; unverifiable citations are removed or softened
- [x] **FACT-04**: Each claim carries an evidence-strength label (one study / replicated / debated) justified by the verifier and reflected in narration
- [x] **FACT-05**: Rewrite loop is capped; on exhaustion the run fails closed (no publish) and alerts
- [x] **FACT-06**: Verified sources are written into each video's description

### Variation

- [x] **VAR-01**: A seeded variation engine selects narrative archetype (≥4), visual components (≥6 neon beat types, one beat per sentence), layout, accent, and pacing per video, frozen into render props
- [x] **VAR-02**: No archetype + layout combination repeats within the last N videos (history constraint)
- [x] **VAR-03**: Hook pattern is chosen from a rotating library (contradiction, scenario, "nobody tells you", number, confession; "question" dropped because D-17 always opens with the title question) and logged per video
- [x] **VAR-04**: A similarity gate rejects scripts too similar to the last 20–30 scripts
- [x] **VAR-05**: Every video uses a loopable ending whose last line flows into the opening question (D-17, owner decision 2026-12-03)

### Audio

- [x] **AUDIO-01**: Voiceover is generated with edge-tts using explicit WordBoundary timings behind a swappable TTS provider interface
- [x] **AUDIO-02**: Word timings are validated and snapped to the audio (ffmpeg silencedetect) so captions stay in sync
- [x] **AUDIO-03**: edge-tts Ryan (en-GB-RyanNeural +12%) is the automatic fallback voice when fal/ElevenLabs Brian fails (Kokoro dropped, D-06)
- [x] **AUDIO-04**: A CC0 music/SFX bed from a committed, license-manifested pack plays under narration with ducking

### Render

- [x] **RENDER-01**: Remotion renders 1080×1920 H.264 motion-graphics videos from JSON props, deterministically (no unseeded randomness)
- [x] **RENDER-02**: Word-by-word highlighted captions render within platform safe zones
- [x] **RENDER-03**: The Shorts cut (benchmarked at the 75s worst case) renders successfully on a free GitHub Actions runner within time/memory limits
- [x] **RENDER-04**: A QA gate checks duration, resolution, audio present, caption count, caption overflow, contrast, and loudness (~-14 LUFS) and blocks publish on failure

### Metadata

- [x] **META-01**: Pipeline generates a YouTube title (<100 chars), description (with sources), and 3–5 hashtags

### Publishing

- [x] **PUB-01**: The Shorts cut auto-publishes to YouTube Shorts via YouTube Data API v3, and the pipeline asserts the video is actually public
- [x] **PUB-05**: YouTube access is unblocked: Google OAuth consent screen "In production" (homepage + privacy policy hosted on GitHub Pages), refresh token minted, live public test upload verified

### Operations

- [x] **OPS-01**: A GitHub Actions cron runs the pipeline daily, with a backup schedule and a concurrency group so only one run executes
- [x] **OPS-02**: Run state (topic history, manifest, per-platform publish ledger) persists on a dedicated `state` branch; MP4s are never committed
- [x] **OPS-03**: A re-run never double-posts: per-platform receipts, "attempting" markers, and reconcile-before-retry
- [x] **OPS-04**: Failures open (or update) a single GitHub issue with a log link; retries are bounded
- [x] **OPS-05**: Token health is checked each run and alerts fire before the Google OAuth refresh token is revoked or expires
- [x] **OPS-06**: An external dead-man's switch alerts if the daily run stops happening (incl. 60-day schedule auto-disable)
- [x] **OPS-07**: A review-gate switch (off by default) pauses publishing and requires approval
- [x] **OPS-08**: A dry-run mode produces and renders without publishing
- [ ] **OPS-09**: A performance log pulls views per video and per hook pattern into a CSV in the repo

## v2 Requirements

- **TRUST-01**: On-screen citation chip (author, year) when a study is named
- **TRUST-02**: Automatic per-platform AI/synthetic-content disclosure flags (set manually per platform policy until then; re-check rules before go-live)
- **GROW-01**: Hook A/B feedback loop driven by performance log
- **GROW-02**: Second rotating voice
- **PLAT-01**: Instagram Reels publishing (was PUB-02; dropped from v1 2026-12-01)
- **PLAT-02**: TikTok publishing (was PUB-03; dropped from v1 2026-12-01)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Long-form YouTube videos | v1 is shorts only; revisit after traction |
| Non-English channels | English only for highest-paying audiences |
| Stock footage / AI-generated imagery | Motion graphics only — consistency, cost, no licensing/reuse risk |
| Paid TTS or video generation | Near-zero budget |
| Analytics dashboard, sponsorship tooling | CSV log is enough; monetization beyond payouts handled manually |
| Instagram Reels, TikTok, Facebook Reels, other platforms | Owner decision 2026-12-01: YouTube Shorts only (see PLAT-01/02 in v2) |
| Paid servers / VPS | GitHub Actions free tier is the runtime |
| Engagement bots, auto-comments | ToS violation and ban risk |
| Uploading both cuts to YouTube | Near-duplicate repetition signal |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| RENDER-01 | Phase 1 | Complete |
| RENDER-02 | Phase 1 | Complete |
| RENDER-03 | Phase 1 | Complete |
| AUDIO-01 | Phase 1 | Complete |
| PUB-05 | Phase 1 | Complete |
| TOPIC-01 | Phase 2 | Complete |
| TOPIC-02 | Phase 2 | Complete |
| TOPIC-03 | Phase 2 | Complete |
| SCRIPT-01 | Phase 2 | Complete |
| SCRIPT-02 | Phase 2 | Complete |
| SCRIPT-03 | Phase 2 | Complete |
| SCRIPT-04 | Phase 2 | Complete |
| FACT-01 | Phase 2 | Complete |
| FACT-02 | Phase 2 | Complete |
| FACT-03 | Phase 2 | Complete |
| FACT-04 | Phase 2 | Complete |
| FACT-05 | Phase 2 | Complete |
| FACT-06 | Phase 2 | Complete |
| VAR-01 | Phase 2 | Complete |
| VAR-02 | Phase 2 | Complete |
| VAR-03 | Phase 2 | Complete |
| VAR-04 | Phase 2 | Complete |
| VAR-05 | Phase 2 | Complete |
| AUDIO-02 | Phase 2 | Complete |
| AUDIO-03 | Phase 2 | Complete |
| AUDIO-04 | Phase 2 | Complete |
| RENDER-04 | Phase 2 | Complete |
| META-01 | Phase 2 | Complete |
| OPS-08 | Phase 2 | Complete |
| PUB-01 | Phase 3 | Complete |
| OPS-01 | Phase 3 | Complete |
| OPS-02 | Phase 3 | Complete |
| OPS-03 | Phase 3 | Complete |
| OPS-04 | Phase 3 | Complete |
| OPS-05 | Phase 3 | Complete |
| OPS-06 | Phase 3 | Complete |
| OPS-07 | Phase 3 | Complete |
| TOPIC-04 | Phase 4 | Pending |
| OPS-09 | Phase 4 | Pending |

**Coverage:**

- v1 requirements: 39 total (PUB-02/03/04 dropped 2026-12-01)
- Mapped to phases: 39
- Unmapped: 0 ✓

---
*Requirements defined: 2026-11-30*
*Last updated: 2026-12-08 — SCRIPT-01/FACT-01 (Sonnet writer), VAR-03 (hook list), VAR-05 (always loop) aligned with owner decisions (02-13 verification). Earlier 2026-12-03 — FACT-01 reworded: independent Sonnet fact-checker (R-1, plan 02-12). Earlier (2026-12-02): AUDIO-02/03 reworded (silencedetect snap, edge Ryan fallback; Whisper/Kokoro dropped per R-2, D-06)*
