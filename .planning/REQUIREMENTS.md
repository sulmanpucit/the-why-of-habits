# Requirements: Psychology Explained

**Defined:** 2026-11-30
**Core Value:** Every day, without human involvement, a scientifically accurate, non-templated psychology short is rendered and published — accurate and original enough that platforms keep it monetizable.

## v1 Requirements

### Topics

- [ ] **TOPIC-01**: Pipeline selects the next topic from a seeded backlog (60+ everyday-habit topics) stored in the repo, with status queued/used/rejected
- [ ] **TOPIC-02**: Pipeline rejects a topic whose slug or underlying psychological concept was already used (exact + semantic dedupe)
- [ ] **TOPIC-03**: Topics carry a series tag (e.g. "Habits at work", "Body language") that appears in metadata
- [ ] **TOPIC-04**: A weekly job proposes new habit topics via Claude Haiku, deduped against history, and adds them to the backlog

### Script

- [ ] **SCRIPT-01**: Pipeline generates a structured JSON script (hook, habit, concept, payoff; per-scene narration) via `claude-haiku-5-5`
- [ ] **SCRIPT-02**: Each topic yields two scripts — ~45s (Shorts/Reels) and 61–75s (TikTok) — where the long cut adds depth, not filler
- [ ] **SCRIPT-03**: The hook delivers text and voice at frame 0 and its promise is paid off in the script
- [ ] **SCRIPT-04**: Scripts contain no medical/diagnostic claims or therapy advice (guardrail + check)

### Fact-check

- [ ] **FACT-01**: A separate adversarial Haiku call verifies every claim maps to a named concept/author/year and returns pass/rewrite/reject
- [ ] **FACT-02**: Scripts invoking known debunked/contested findings (myth denylist: power posing, ego depletion, Stanford prison experiment, learning styles, 10% brain, etc.) are rejected or reframed
- [ ] **FACT-03**: Named studies are verified to exist via Crossref or Semantic Scholar; unverifiable citations are removed or softened
- [ ] **FACT-04**: Each claim carries an evidence-strength label (one study / replicated / debated) justified by the verifier and reflected in narration
- [ ] **FACT-05**: Rewrite loop is capped; on exhaustion the run fails closed (no publish) and alerts
- [ ] **FACT-06**: Verified sources are written into each video's description

### Variation

- [ ] **VAR-01**: A seeded variation engine selects narrative archetype (≥4), scene components (≥6), layout, accent, and pacing per video, frozen into render props
- [ ] **VAR-02**: No archetype + layout combination repeats within the last N videos (history constraint)
- [ ] **VAR-03**: Hook pattern is chosen from a rotating library (contradiction, question, scenario, "nobody tells you", number) and logged per video
- [ ] **VAR-04**: A similarity gate rejects scripts too similar to the last 20–30 scripts
- [ ] **VAR-05**: Some videos (not all) use a loopable ending whose last line flows into the first

### Audio

- [ ] **AUDIO-01**: Voiceover is generated with edge-tts using explicit WordBoundary timings behind a swappable TTS provider interface
- [ ] **AUDIO-02**: Word timings are validated/aligned (Whisper) so captions stay in sync
- [ ] **AUDIO-03**: Kokoro serves as an automatic fallback voice if edge-tts fails or is blocked from runner IPs
- [ ] **AUDIO-04**: A CC0 music/SFX bed from a committed, license-manifested pack plays under narration with ducking

### Render

- [ ] **RENDER-01**: Remotion renders 1080×1920 H.264 motion-graphics videos from JSON props, deterministically (no unseeded randomness)
- [ ] **RENDER-02**: Word-by-word highlighted captions render within platform safe zones
- [ ] **RENDER-03**: Both cuts render successfully on a free GitHub Actions runner within time/memory limits
- [ ] **RENDER-04**: A QA gate checks duration, resolution, audio present, caption count, caption overflow, contrast, and loudness (~-14 LUFS) and blocks publish on failure

### Metadata

- [ ] **META-01**: Pipeline generates per-platform title (<100 chars), description (with sources), and 3–5 hashtags

### Publishing

- [ ] **PUB-01**: The ~45s cut auto-publishes to YouTube Shorts via YouTube Data API v3, and the pipeline asserts the video is actually public
- [ ] **PUB-02**: The ~45s cut auto-publishes to Instagram Reels via Graph API (resumable upload, R2 fallback), with long-lived token rotation
- [ ] **PUB-03**: The 61–75s cut publishes to TikTok via a publisher with direct-post / inbox / disabled modes (inbox or manual fallback until audit passes)
- [ ] **PUB-04**: Only one cut per platform is ever uploaded; no identical cross-posts or watermarks
- [ ] **PUB-05**: Platform access is unblocked: Google OAuth consent screen "In production", Meta app configured, TikTok audit submitted

### Operations

- [ ] **OPS-01**: A GitHub Actions cron runs the pipeline daily, with a backup schedule and a concurrency group so only one run executes
- [ ] **OPS-02**: Run state (topic history, manifest, per-platform publish ledger) persists on a dedicated `state` branch; MP4s are never committed
- [ ] **OPS-03**: A re-run never double-posts: per-platform receipts, "attempting" markers, and reconcile-before-retry
- [ ] **OPS-04**: Failures open (or update) a single GitHub issue with a log link; retries are bounded
- [ ] **OPS-05**: Token health is checked each run and alerts fire before OAuth/Instagram/TikTok tokens expire
- [ ] **OPS-06**: An external dead-man's switch alerts if the daily run stops happening (incl. 60-day schedule auto-disable)
- [ ] **OPS-07**: A review-gate switch (off by default) pauses publishing and requires approval
- [ ] **OPS-08**: A dry-run mode produces and renders without publishing
- [ ] **OPS-09**: A performance log pulls views per video and per hook pattern into a CSV in the repo

## v2 Requirements

- **TRUST-01**: On-screen citation chip (author, year) when a study is named
- **TRUST-02**: Automatic per-platform AI/synthetic-content disclosure flags (set manually per platform policy until then; re-check rules before go-live)
- **GROW-01**: Hook A/B feedback loop driven by performance log
- **GROW-02**: Second rotating voice

## Out of Scope

| Feature | Reason |
|---------|--------|
| Long-form YouTube videos | v1 is shorts only; revisit after traction |
| Non-English channels | English only for highest-paying audiences |
| Stock footage / AI-generated imagery | Motion graphics only — consistency, cost, no licensing/reuse risk |
| Paid TTS or video generation | Near-zero budget |
| Analytics dashboard, sponsorship tooling | CSV log is enough; monetization beyond payouts handled manually |
| Facebook Reels / other platforms | Focus on YouTube, Instagram, TikTok |
| Paid servers / VPS | GitHub Actions free tier is the runtime |
| Engagement bots, auto-comments | ToS violation and ban risk |
| Uploading both cuts to YouTube | Near-duplicate repetition signal |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| RENDER-01 | Phase 1 | Pending |
| RENDER-02 | Phase 1 | Pending |
| RENDER-03 | Phase 1 | Pending |
| AUDIO-01 | Phase 1 | Pending |
| PUB-05 | Phase 1 | Pending |
| TOPIC-01 | Phase 2 | Pending |
| TOPIC-02 | Phase 2 | Pending |
| TOPIC-03 | Phase 2 | Pending |
| SCRIPT-01 | Phase 2 | Pending |
| SCRIPT-02 | Phase 2 | Pending |
| SCRIPT-03 | Phase 2 | Pending |
| SCRIPT-04 | Phase 2 | Pending |
| FACT-01 | Phase 2 | Pending |
| FACT-02 | Phase 2 | Pending |
| FACT-03 | Phase 2 | Pending |
| FACT-04 | Phase 2 | Pending |
| FACT-05 | Phase 2 | Pending |
| FACT-06 | Phase 2 | Pending |
| VAR-01 | Phase 2 | Pending |
| VAR-02 | Phase 2 | Pending |
| VAR-03 | Phase 2 | Pending |
| VAR-04 | Phase 2 | Pending |
| VAR-05 | Phase 2 | Pending |
| AUDIO-02 | Phase 2 | Pending |
| AUDIO-03 | Phase 2 | Pending |
| AUDIO-04 | Phase 2 | Pending |
| RENDER-04 | Phase 2 | Pending |
| META-01 | Phase 2 | Pending |
| OPS-08 | Phase 2 | Pending |
| PUB-01 | Phase 3 | Pending |
| OPS-01 | Phase 3 | Pending |
| OPS-02 | Phase 3 | Pending |
| OPS-03 | Phase 3 | Pending |
| OPS-04 | Phase 3 | Pending |
| OPS-05 | Phase 3 | Pending |
| OPS-06 | Phase 3 | Pending |
| OPS-07 | Phase 3 | Pending |
| PUB-02 | Phase 4 | Pending |
| PUB-03 | Phase 4 | Pending |
| PUB-04 | Phase 4 | Pending |
| TOPIC-04 | Phase 4 | Pending |
| OPS-09 | Phase 4 | Pending |

**Coverage:**
- v1 requirements: 42 total
- Mapped to phases: 42
- Unmapped: 0 ✓

---
*Requirements defined: 2026-11-30*
*Last updated: 2026-11-30 after initial definition*
