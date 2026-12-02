---
phase: 01-foundation-render-feasibility-platform-unblocking
verified: 2026-12-02T13:45:00Z
status: human_needed
score: 5/6 must-haves verified (1 time-gated, awaiting 2026-12-10)
overrides_applied: 0
deferred:
  - truth: "Pipeline asserts an uploaded video is actually public via an anonymous-visibility check (the watch-URL HTTP 200 probe is unreliable)"
    addressed_in: "Phase 3"
    evidence: "PUB-01: 'The Shorts cut auto-publishes to YouTube Shorts via YouTube Data API v3, and the pipeline asserts the video is actually public'; STATE.md deferred item: replace the watch-URL probe with oEmbed"
human_verification:
  - test: "On or after 2026-12-10, run `gh workflow run yt-token-check.yml` and inspect the result"
    expected: "ok:true, channelTitle 'The Why Of Habits' (the refresh token minted 2026-12-02T12:28Z still works after more than 7 days)"
    why_human: "Time-gated. Proving the token survives Testing-mode's 7-day expiry needs elapsed wall-clock time. Day-0 baseline run 46890685978 passed."
  - test: "Watch out/short45.mp4 (re-rendered 2026-12-02 with the en-GB-RyanNeural +12% fixture) on a phone-sized viewer, ideally with a Shorts UI overlay"
    expected: "Ryan's voice is clear. 1-3 word captions stay in sync and the active word pops in the accent color. Nothing sits in the right 120 px or bottom 320 px. The hook title is visible on frame 0."
    why_human: "Audio/caption sync feel and visual safe-zone fit under the real Shorts overlay are perceptual checks. The 01-02 human-check was planned against the Ava render and no sign-off on the Ryan render is recorded."
---

# Phase 1: Foundation, Render Feasibility & Platform Unblocking Verification Report

**Phase Goal:** A real voiced, word-captioned 1080x1920 short renders on a free GitHub Actions runner, and YouTube publishing access is unblocked.
**Verified:** 2026-12-02T13:45:00Z
**Status:** human_needed
**Re-verification:** No. This is the initial verification.
**Scope:** YouTube Shorts only (D-16). IG/TikTok/Meta items and the removed SC5 were not assessed. The voice is en-GB-RyanNeural +12% (D-04 superseded).

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: From a hand-written JSON fixture, the pipeline produces a 1080x1920 H.264 MP4 with edge-tts voiceover and word-by-word highlighted captions inside safe zones | VERIFIED | I ran `pnpm run smoke` myself and got PASS: `out/short45.mp4` is 1080x1920 h264/yuv420p with AAC audio, 46.6 s, rendered in 51.8 s. The fixture `fixtures/short45/script.json` has voice en-GB-RyanNeural and rate +12%, and its `words.json` comes from WordBoundary. `Captions.tsx` highlights the active token (`color: active ? accent`, spring scale 1.12) and renders with `whiteSpace: "pre"`. `captionPages.test.ts` asserts that every caption page of both fixtures is 1-3 tokens and inside `SAFE_ZONE` (top 210, bottom 320, left 60, right 120). Perceptual review is human item 2 |
| 2 | SC2: Re-rendering the same props yields the same video (no unseeded randomness) | VERIFIED | I ran `pnpm run determinism fixtures/short45 2` myself on the current Ryan fixture: `{"framemd5Equal":true,"audioMd5Equal":true,"fileHashEqual":true}`. `check:random` passes. `IconScene.tsx` uses only the seeded `random(\`${seed}-${sceneId}-${n}\`)`. The runner determinism check passed in 3/3 bench runs. Caveat: output is bit-identical only at equal concurrency (1 vs 2 differs), so CI pins 2 |
| 3 | SC3: A ~75s cut renders on a free GitHub Actions runner within time and memory limits, benchmark recorded | VERIFIED | `gh run list` confirms render-bench runs 46771157409, 46774824161 and 46797009274 succeeded. `docs/BENCHMARK.md`: short75 at 79-137 s wall, peak 23% RAM, 45 min timeout. Caveat (WARNING): the runs used the earlier Ava fixture (71.9 s). The Ryan fixture is 73.5 s (+2%), and no render-bench has run since commit 981f4fc. Render code is unchanged, so the margin is about 20x on time and 4x on memory |
| 4 | SC4a: A live public test upload from the production-mode Google project confirms uploads are public (not private-locked), and the consent screen is In production | VERIFIED | Run 46890197335 log: `{"videoId":"nnDl7_y9Fx4","privacyStatus":"public","uploadStatus":"processed",...,"deleted":true,"deleteError":null,"quotaErrors":[]}`. `privacyStatus` comes from a post-processing `videos.list` (`waitForProcessed`), not from echoing the request, so it is the server's authoritative state. YouTube's private-lock for unverified projects shows up there as `private`, and that did not happen. The anonymous watch-URL probe failed, but the probe itself is invalid (it returns 200 for deleted IDs and was gated on the runner), so I discount it as evidence. The consent screen being "In production" rests on PLATFORM-STATUS.md plus a refresh token minted for an External app. Pages home/privacy/terms return 200 (checked by curl). The repo is PUBLIC, and the YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN secrets exist |
| 5 | SC4b: The refresh token survives beyond 7 days | UNCERTAIN (time-gated) | Day-0 check (run 46890685978) succeeded. The day-8 check cannot run before 2026-12-10. This is human item 1 |
| 6 | AUDIO-01: edge-tts with explicit WordBoundary behind a swappable TTS provider interface | VERIFIED | `edge_tts_cli.py` passes `boundary="WordBoundary"`. `EdgeTtsProvider` converts ticks to ms and runs `validateTimings`. `getTtsProvider()` is a registry keyed by `TTS_PROVIDER`. edge-tts worked from the runner in 9/9 attempts, so D-07 was not triggered |

**Score:** 5/6 truths verified. One is waiting on time, not on failed work.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | A reliable anonymous public-visibility assertion (replace the watch-URL probe with oEmbed and record the HTTP status) | Phase 3 | PUB-01 "pipeline asserts the video is actually public"; STATE.md deferred item |

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `packages/core/src/{schemas,props,tokens,captionPages}.ts` | VERIFIED | Substantive, tested (34/34 vitest pass), and used by video/render/pipeline |
| `packages/audio/src/{edgeTts,timing,index}.ts`, `python/edge_tts_cli.py` | VERIFIED | Wired via `apps/pipeline/src/commands/tts.ts` and tts-smoke in CI |
| `packages/video/src/{Root,Short,Captions}.tsx`, `scenes/*` | VERIFIED | The rendered MP4 passes ffprobe. `calculateMetadata` derives duration from the audio |
| `packages/render/src/index.ts`, `apps/pipeline/src/commands/render.ts` | VERIFIED | Exercised by smoke and determinism (this run) |
| `.github/workflows/{ci,render-bench,yt-test-upload,yt-token-check}.yml` | VERIFIED | All have successful or evidential runs in `gh run list` |
| `packages/publishers/src/youtube/{client,testUpload}.ts` | VERIFIED | Live run evidence. `anonymousWatchOk` is known to be unreliable (deferred) |
| `docs/BENCHMARK.md`, `docs/PLATFORM-STATUS.md`, `docs/BRAND.md`, Pages html | VERIFIED | Present and consistent with run logs |
| `packages/state/src/index.ts` | INFO | `export {}` placeholder, intentionally left for a later phase |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| fixture script.json | narration.mp3 + words.json | `pipeline tts` -> `getTtsProvider` -> edge_tts_cli.py | WIRED |
| words.json | VideoProps.captionPages | `buildVideoProps` -> `buildCaptionPages` (createTikTokStyleCaptions) | WIRED |
| VideoProps | MP4 | `renderShort` -> Remotion `Short` composition | WIRED (rendered this run) |
| render-bench artifact | YouTube upload | yt-test-upload.yml `download-artifact` by run-id -> `yt-test-upload` command | WIRED (run 46890197335) |
| GitHub Secrets | OAuth client | `createYouTubeClient` refresh-token flow | WIRED (day-0 token check ok) |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real Data | Status |
|----------|------|--------|-----------|--------|
| Captions.tsx | captionPages | words.json (edge-tts WordBoundary) via buildVideoProps | Yes | FLOWING |
| Short.tsx Audio | audioFile | fixture narration.mp3 copied to the public dir | Yes (AAC stream present, 46.6 s) | FLOWING |
| yt-test-upload result | privacyStatus | `videos.list` after processing | Yes (server state) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Unit tests | `pnpm test` (Node 22) | 6 files, 34 tests passed | PASS |
| Remotion pins exact | `node scripts/check-remotion-pins.mjs` | all 4.0.548 | PASS |
| No unseeded randomness | `pnpm run check:random` | PASS | PASS |
| E2E render, Ryan fixture | `pnpm run smoke` | 1080x1920 h264/yuv420p, aac, 46.6 s | PASS |
| Determinism, Ryan fixture | `pnpm run determinism fixtures/short45 2` | frame/audio/file hashes equal | PASS |
| Policy pages live | curl Pages home/privacy/terms | 200/200/200 | PASS |
| Live upload evidence | `gh run view 46890197335 --log` | public/processed/deleted | PASS (API) |

### Probe Execution

No `scripts/*/tests/probe-*.sh` were declared or found. Step 7c: N/A.

### Requirements Coverage

| Requirement | Description | Status | Evidence |
|-------------|-------------|--------|----------|
| RENDER-01 | 1080x1920 H.264 from JSON props, deterministic | SATISFIED | Truths 1, 2 |
| RENDER-02 | Word-by-word highlighted captions in safe zones | SATISFIED (perceptual check is a human item) | Truth 1 |
| RENDER-03 | 75s worst case renders on a free runner | SATISFIED | Truth 3 (benchmark predates the voice swap; see warning) |
| AUDIO-01 | edge-tts WordBoundary behind a swappable provider | SATISFIED | Truth 6 |
| PUB-05 | Consent In production, Pages policy, token minted, live public test | SATISFIED except the 7-day survival proof | Truths 4, 5 |

No orphaned requirements: REQUIREMENTS.md maps exactly these five IDs to Phase 1. Bookkeeping: the REQUIREMENTS.md checkboxes and traceability table still show RENDER-01/02/03 and PUB-05 as Pending/unchecked, and STATE.md "Current Position" still says "Plan 1 of 7 / 0%". This is doc drift, not a code gap.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (all src/scripts/workflows) | - | TBD/FIXME/XXX/TODO/HACK | none found | - |
| apps/pipeline/src/commands/yt-test-upload.ts | ~63 | `anonymousWatchOk(id).catch(() => false)` swallows the HTTP status, and the probe is semantically invalid | WARNING | Already deferred to Phase 3 (oEmbed) |
| packages/core/src/captionPages.ts | fitFontSize | Width estimated with CHAR_W 0.62. With `white-space: pre` and a 64 px floor, a very long word could overflow 840 px | INFO | Fixtures pass. Phase 2 QA gate (RENDER-04) covers caption overflow |

### Human Verification Required

### 1. Day-8 refresh-token survival

**Test:** On or after 2026-12-10, run `gh workflow run yt-token-check.yml`.
**Expected:** `ok:true`, channel "The Why Of Habits".
**Why human:** Time-gated. This completes SC4's "refresh token survives beyond 7 days".

### 2. Ryan-voiced render review

**Test:** Watch `out/short45.mp4` (re-rendered during this verification from the Ryan +12% fixture) on a phone-sized viewer with a Shorts overlay.
**Expected:** Captions are in sync, the active word pops, nothing sits in the right 120 px or bottom 320 px, and the hook shows on frame 0.
**Why human:** These are perceptual checks, and no sign-off on the post-voice-swap render is recorded. The planned caption restyle todo does not block this.

### Gaps Summary

No blocking gaps. The phase goal is achieved in the codebase. I re-ran the render myself on the current fixture, it is deterministic, the runner benchmark is recorded with large headroom, and the live API upload landed public and processed on an unverified production-mode project, which resolves the private-lock question. The failed "anonymous HTTP 200" sub-check is a defect in the probe, not evidence of a private lock. I judge SC4's public criterion met on the API evidence, and the probe fix is deferred to Phase 3 (PUB-01).

Non-blocking warnings:
- The runner benchmark predates the voice swap (71.9 s Ava cut vs the current 73.5 s Ryan cut). Optional: re-dispatch `render-bench.yml` once to refresh the numbers.
- Doc drift in REQUIREMENTS.md and STATE.md (status fields not updated).

---

_Verified: 2026-12-02T13:45:00Z_
_Verifier: Claude (gsd-verifier)_

## Human verification log

- 2026-12-02: Owner watched `out/short45.mp4` (ElevenLabs Brian via fal, 49.9s) and confirmed captions in sync, safe zones clear, hook visible on frame 0. Item 2 closed.
- Pending: Day-8 token check on/after 2026-12-10 (`gh workflow run yt-token-check.yml`, expect ok:true).
