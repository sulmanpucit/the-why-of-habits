> **Scope note (2026-12-01):** v1 is YouTube Shorts only. Instagram/TikTok material below is historical research kept for a possible v2 (see PROJECT.md).

# Technology Stack

**Project:** Psychology Explained (automated faceless short-form pipeline)
**Researched:** 2026-11-30
**Overall confidence:** MEDIUM-HIGH (versions verified against npm/PyPI/official docs on 2026-11-30; platform-policy items flagged individually)

## Headline corrections to PROJECT.md assumptions

1. **Haiku is now 5.5, not 4.5.** Current model ID is `claude-haiku-5-5` (pinned snapshot, no date suffix). Priced "from $0.10 in / $0.50 out per MTok" (Haiku 4.5 was $1/$5). Retirement not sooner than 2027-10-07. HIGH (platform.claude.com models overview, fetched today).
2. **YouTube "unverified project = private-only" appears to no longer be in the official docs.** Current `videos.insert` and the uploading guide say: "Videos uploaded from unverified API projects are not restricted to private viewing mode" and "You don't need an API Compliance Audit to upload public or unlisted videos." Default quota is **100 `videos.insert` calls/day in a separate bucket (1 unit each)**, not the old 1,600 units of 10,000. MEDIUM-HIGH: this contradicts widely-cited 2020-era behavior, so **the first phase must do a live test upload with `privacyStatus: "public"` from a fresh project before building anything on it.** Keep the OAuth consent screen in "In production" (not "Testing") or refresh tokens expire after 7 days.
3. **TikTok is the one platform that really is gated.** Unaudited clients are forced to private viewing mode (official docs, verified); posts made while unaudited stay private forever; unaudited clients are capped at 5 posting users per 24h and require the account to be private at post time. HIGH.
4. **GitHub Actions free tier is "$12 of compute/month" (about 2,000 Linux 2-core minutes), and standard runners in public repos are free and uncounted.** HIGH (GitHub billing docs).

## Recommended Stack

### Core Framework (rendering)
| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Node.js | 22 LTS (or current 24 LTS) | Runtime for Remotion + orchestration | Remotion needs a modern Node; pin via `actions/setup-node`. MEDIUM on exact LTS choice, either works |
| TypeScript | 5.x | All pipeline code | One language across renderer and orchestrator (script gen, TTS wrapper, uploaders) |
| remotion, @remotion/cli, @remotion/renderer, @remotion/bundler | 4.0.548 | Compose + render 1080x1920 | Verified latest on npm. **All @remotion/* packages must be pinned to the identical exact version (no `^`)**; mismatched versions throw at render time |
| @remotion/captions | 4.0.548 | `Caption` type + `createTikTokStyleCaptions` | Official word-by-word paging. Use `combineTokensWithinMilliseconds` low for one-word pages; `breakOnSilenceAfterMilliseconds` exists since 4.0.514 |
| @remotion/transitions, @remotion/shapes, @remotion/motion-blur, @remotion/paths | 4.0.548 | Scene transitions, vector shapes, animated icons | Enough for varied motion graphics with zero asset licensing. Use `@remotion/google-fonts` for fonts (OFL) |
| @remotion/install-whisper-cpp | 4.0.548 | Optional forced alignment / caption fallback | Runs whisper.cpp on CPU in CI (`tiny.en`/`base.en`); used only if TTS word boundaries are missing |

Remotion license: free for individuals / companies of up to 3 people, including automated use (per PROJECT.md; the docs license page did not restate it when fetched, so **re-confirm at remotion.pro/license** before launch). MEDIUM.

### LLM (script + fact-check)
| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| @anthropic-ai/sdk | 1.15.0 | Claude API client | Official TS SDK (npm latest). Use structured output / tool-use with a JSON schema so scripts parse deterministically |
| Model `claude-haiku-5-5` | n/a | Script drafting + claim extraction + fact-check | Current Haiku; 1M context, 128K out, adaptive thinking (default effort `medium`). Cost at 1 video/day is pennies. Set `effort` explicitly; do not assume thinking can be disabled on every model (check Models API `capabilities.thinking`) |
| zod | pin to whatever Remotion's schema integration requires (npm latest is 4.6.7) | Validate LLM JSON and Remotion props | LOW: Remotion historically pinned zod 3.x for `calculateMetadata`/schema props; check Remotion docs before choosing 3 vs 4 |

Fact-check design note: Haiku has no browsing in this flow. Prompt it to cite a named study/author/year, then run a **second, separate Haiku call as adversarial verifier** ("is this a pop-psych myth? replication status?"). Consider escalating only the verifier to `claude-sonnet-5-5` ($2/$10 per MTok) since volume is tiny; cost stays under a few dollars per month. MEDIUM (design judgment, not a sourced fact).

### TTS with word timestamps
| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| **edge-tts (Python)** | 7.4.2 (released 2026-11-30) | Primary voice, neural Microsoft voices, free | Actively maintained (dozens of fixes merged in the last 48h, including WebSocket early-close detection/retry and truncated-audio reporting). Supports `boundary="WordBoundary"` (**default is `SentenceBoundary`, so you must request WordBoundary explicitly**) |
| **Kokoro (`kokoro` PyPI)** | 0.9.4 (Apache-2.0, Apache weights) | Offline fallback TTS, no network dependency | Cleanly licensed for commercial use, runs on CPU in CI, immune to Microsoft IP blocking. Python `KPipeline` yields per-token output; **word timestamps not verified**, so pair with Whisper alignment |
| @remotion/install-whisper-cpp / whisper.cpp | 4.0.548 | Forced alignment of any TTS audio | Makes caption timing engine-independent; makes TTS swappable |

**Reliability in CI (honest assessment):** edge-tts is an unofficial client of Microsoft Edge's read-aloud websocket. There is no SLA and no commercial license from Microsoft for this endpoint; Microsoft rotates the `Sec-MS-GEC` token/client version and has returned 403s to some cloud/datacenter IPs (reports found are anecdotal; no GitHub-Actions-specific fix was found). Treat it as "works until it doesn't." Required mitigations: (a) pin and regularly bump `edge-tts`, (b) retry with backoff, (c) **always build the Kokoro fallback in the same phase**, (d) cache nothing from TTS that you cannot regenerate. Commercial-use licensing of edge-tts output is a grey area (no explicit license grant); Kokoro is the legally clean path if this is a worry. MEDIUM.

**Piper (`piper-tts` 1.8.0): not recommended as default.** The engine is GPL-3.0-or-later and voice model licenses vary per voice, which adds compliance work; quality is below Kokoro. Skip unless Kokoro fails CPU-speed testing.

**Decision:** edge-tts primary (best voice quality per effort) + Whisper alignment always run as validator/fallback + Kokoro as engine fallback. If the roadmap wants zero third-party-terms risk, flip: Kokoro primary.

### Caption timing
| Approach | Use |
|----------|-----|
| edge-tts `WordBoundary` events (offset/duration in 100ns ticks; convert to ms) | Primary source, mapped into Remotion `Caption[]` (`text` with leading space, `startMs`, `endMs`, `timestampMs`, `confidence: null`) |
| whisper.cpp `tiny.en`/`base.en` via `@remotion/install-whisper-cpp` with word-level output | Fallback and for Kokoro audio; adds ~20-60s CI time (estimate) |
| `createTikTokStyleCaptions` | Group into pages and render with `white-space: pre`; highlight active token by `fromMs/toMs` |

Rule: audio duration (via `ffprobe`) drives `calculateMetadata` for composition length, never the script's estimated length.

### Music (royalty-free)
| Option | Verdict |
|--------|---------|
| **Curated CC0/own-license pack committed to the repo (~15-20 tracks) with a `licenses.json` manifest** | **Recommended.** No API, no runtime dependency, auditable. Take from CC0 sources (e.g., Free Music Archive CC0 filter) or tracks with explicit commercial licenses; store proof of license/URL per track |
| Procedurally generated ambient beds (ffmpeg/Web Audio synth in Remotion) | Good zero-risk supplement and helps anti-template variation |
| YouTube Audio Library | **Do not use.** No API; terms limit use to YouTube, not IG/TikTok redistribution |
| Pixabay Music | Usable by license, but no stable API contract and Content ID claims on re-uploaded tracks are a known issue. Only hand-pick, never auto-fetch |
| Kevin MacLeod (CC-BY) | Requires attribution in every description; automatable but adds a failure mode |

Duck music to about -22 LUFS under voice; normalize voice with ffmpeg `loudnorm` to about -14 LUFS. LOW-MEDIUM: sources not individually verified; the manifest-per-track rule matters more than the source.

### Publishing

| Platform | Mechanism | Library | Key facts |
|----------|-----------|---------|-----------|
| YouTube Shorts | Data API v3 `videos.insert` (resumable upload) | `googleapis` 190.0.0 (or raw `fetch`) | 100 uploads/day default, 1 unit each in own bucket. Shorts = vertical, <=3 min, include `#Shorts` optional. Set `status.containsSyntheticMedia` (field exists on `videos.insert`) honestly for AI voice. Store OAuth **refresh token** in GitHub Secrets; the client exchanges it each run. Consent screen must be "In production" (7-day refresh token expiry in Testing). Use `publishAt` + `privacyStatus: private` if you want scheduled release |
| Instagram Reels | Instagram Graph API: create `REELS` container, then `media_publish` | raw `fetch` (no SDK needed) | **Primary: resumable upload straight from the runner, so no public hosting is needed:** `POST /<IG_USER_ID>/media` with `upload_type=resumable&media_type=REELS` returns container id; `POST https://rupload.facebook.com/ig-api-upload/<VER>/<CONTAINER_ID>` with headers `Authorization: OAuth <token>`, `offset: 0`, `file_size: <bytes>`; poll `status_code`; then `media_publish`. Docs say it needs Facebook Login for Business for the app. Needs Business/Creator account; long-lived token (60 days) must be refreshed on a schedule (store and rotate in a repo-persisted or Secrets-updated flow) |
| Instagram fallback hosting | `video_url` needs a publicly fetchable URL | Cloudflare R2 public bucket (free tier, no egress fee) or GitHub Release asset | Prefer R2 with delete-after-publish. GitHub Release asset URLs redirect to a signed CDN URL that Meta's fetcher may reject (unverified, LOW). Resumable upload makes this fallback rarely necessary |
| TikTok | Content Posting API `/publish/video/init/` with `FILE_UPLOAD` (chunked) | raw `fetch` | Scope `video.publish`. **Unaudited = private-only, posts stay private permanently, 5-user cap, 403 if account public.** Audit is separate from app review and reported at "several days to two weeks"; personal single-user apps may or may not pass (no confirmed reports either way). `PULL_FROM_URL` requires a verified domain, so use `FILE_UPLOAD` |
| TikTok fallbacks | (1) **Inbox/draft upload** (`/inbox/video/init/`, `video.upload` scope): the video lands in the user's TikTok drafts and a human taps Publish; works without audit per community reports (MEDIUM-LOW, verify). (2) Submit for audit with a demo video and a clear description. (3) Third-party poster (Postiz self-hosted, Blotato/Ayrshare paid tiers) which rely on their own audited apps. (4) Browser automation: **do not use**, ToS violation and ban risk | |

Recommendation for roadmap: ship YouTube + Instagram first, treat TikTok as **Phase-later with a manual-publish fallback** (TikTok inbox upload or download artifact) so the pipeline is never blocked on the audit. TikTok Creator Rewards needs public videos over 1 minute, so a private-only API gives zero revenue.

### Infrastructure (CI)
| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| GitHub Actions `ubuntu-24.04` | n/a | Scheduled daily job (`on: schedule` + `workflow_dispatch`) | Free |
| actions/checkout, setup-node, setup-python, cache | v4/v5 current majors (verify when writing workflow) | Standard | |
| Remotion Linux deps | apt list below | Chrome Headless Shell needs system libs | `libnss3 libdbus-1-3 libatk1.0-0 libasound2t64 libxrandr2 libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libgbm-dev libcups2 libcairo2 libpango-1.0-0 libatk-bridge2.0-0` (Ubuntu 24.04; use `libasound2` on 22.04). Also `ffmpeg` is bundled by Remotion but install system `ffmpeg` for loudnorm/ffprobe |
| State persistence | JSON/SQLite committed to repo by the workflow (`git commit` with `GITHUB_TOKEN`, `contents: write`) | Topic backlog, used topics, publish IDs | Simple, auditable. Use a `concurrency:` group to avoid races |
| Failure reporting | `gh issue create` on failure (`issues: write`) | Alerting | Free |

**Budget math (verify on first runs):**
- Free plan: $12/month compute, 2-core Linux at $0.006/min, about 2,000 min/month. **Public repo: standard runners free and unmetered.** Private repo with ~30 daily runs must average under about 65 min/run; realistic run is estimated at 8-20 min (two renders of about 1,350 and 2,250 frames at 30fps on 2 vCPU/7GB RAM, plus TTS, whisper, uploads). That is about 240-600 min/month, comfortably inside budget. (Estimate; benchmark before committing.)
- Per-job limit is 6 hours; runners are 2 vCPU/7GB RAM/14GB disk for standard Linux. Use `--concurrency` of 2 and `--gl=angle` or the default; avoid heavy `<OffthreadVideo>` and large images to keep memory low. MEDIUM (runner specs from general knowledge, not fetched today).
- **Scheduled workflows in public repos are auto-disabled after 60 days without repo activity.** The state-commit step keeps the repo active, but verify; add a keep-alive. MEDIUM.
- Public repo implies the code, prompts, and state are public. Secrets stay secret; if topic backlog secrecy matters use a private repo and the 2,000-minute budget.
- Schedules can start 5-30+ min late under load; do not rely on exact post times.

### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `googleapis` | 190.0.0 | YouTube OAuth2 + upload | Or use `google-auth-library` plus `fetch` to cut install size |
| `zod` | see above | Schema validation | LLM outputs, scene specs |
| `p-retry` | latest | Retry/backoff | TTS, uploads, IG status polling |
| `ffmpeg` / `ffprobe` (system) | apt | Loudness normalization, duration probing, music ducking | Always |
| `@remotion/google-fonts` | 4.0.548 | Fonts | Brand type system |
| `lucide`/`iconify` icon sets (MIT/Apache) or hand-authored SVG | latest | Icons for motion graphics | Anti-template variety without asset licensing |

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Renderer | Remotion on Actions | Remotion Lambda / Cloud Run | Costs money; unnecessary at 1 video/day |
| Renderer | Remotion | ffmpeg-only / MoviePy | Cannot do animated React compositions or word-synced caption styling reasonably |
| LLM | `claude-haiku-5-5` | `claude-haiku-4-5` | Older, 10x pricier per token, superseded |
| LLM | pinned `claude-haiku-5-5` | `*-latest` aliases | Dateless IDs are pinned snapshots; pin and revalidate prompts on bump |
| TTS | edge-tts + Kokoro fallback | Piper | GPL engine + per-voice licenses, lower quality |
| TTS | edge-tts (Python) | `edge-tts-universal` 1.4.0 / `msedge-tts` 2.1.1 (npm) | Third-party JS ports lag Microsoft token changes; the Python original is the reference and most actively fixed. Calling a Python subprocess from Node is acceptable |
| TTS | Free | ElevenLabs/Azure paid | Out of scope (budget); Azure Speech free tier (official, SLA, word boundaries) is a legit stronger-license fallback worth investigating, not verified here |
| Captions | edge-tts boundaries + Whisper validation | Whisper only | Slower, can mis-transcribe psych terms (e.g. "Dunning-Kruger") |
| Instagram media | Resumable upload | Temp hosting | Extra moving part and public exposure |
| TikTok | API + draft-upload fallback | Browser automation | Account-ban risk, ToS violation |
| Music | Committed licensed pack | Runtime fetch from APIs | Content ID and license drift risk |

## Installation

```bash
# Core (pin exact versions, no caret)
npm install --save-exact remotion@4.0.548 @remotion/cli@4.0.548 @remotion/renderer@4.0.548 \
  @remotion/bundler@4.0.548 @remotion/captions@4.0.548 @remotion/transitions@4.0.548 \
  @remotion/shapes@4.0.548 @remotion/google-fonts@4.0.548 @remotion/install-whisper-cpp@4.0.548 \
  @anthropic-ai/sdk@1.15.0 googleapis@190.0.0 zod p-retry react react-dom

# Dev
npm install -D typescript @types/node @types/react tsx

# Python side (TTS)
pip install "edge-tts==7.4.2" "kokoro>=0.9.4" soundfile
sudo apt-get install -y espeak-ng ffmpeg   # espeak-ng required by Kokoro
```

## Do NOT use

- Haiku 4.5 or Claude 3.x Haiku IDs (superseded/retiring).
- `^` ranges on @remotion/* packages.
- YouTube Audio Library, or unverified "free music" scrapers.
- Browser automation for TikTok/Instagram.
- Piper as default TTS (GPL + voice-license overhead).
- Reliance on edge-tts without a fallback.
- Assuming the YouTube private-lock or the old 1,600-unit upload cost: test live (see correction 2).

## Confidence summary

| Item | Confidence | Basis |
|------|------------|-------|
| Remotion 4.0.548, captions API | HIGH | npm + official docs |
| `claude-haiku-5-5`, pricing, retirement | HIGH | Official models overview |
| `@anthropic-ai/sdk` 1.15.0, googleapis 190.0.0, edge-tts 7.4.2 | HIGH | npm/PyPI |
| YouTube unverified uploads not private-locked; 100/day | MEDIUM-HIGH | Official docs (two pages agree); conflicts with older community knowledge; live-test required |
| TikTok audit/private-only | HIGH (policy) / LOW (personal-app audit outcome) | Official docs; audit outcomes unreported |
| Instagram resumable upload flow | MEDIUM-HIGH | Official Meta docs; version number and token-refresh details unverified |
| edge-tts CI reliability and licensing | MEDIUM | Anecdotal reports, no official statement |
| Kokoro word timestamps | LOW | Not confirmed; plan on Whisper alignment |
| Music sourcing | LOW-MEDIUM | General practice, not source-verified |
| Actions minutes/limits | HIGH (billing) / MEDIUM (runner specs, 60-day disable) | GitHub billing docs; rest from general knowledge |

## Sources

- https://platform.claude.com/docs/en/about-claude/models/overview (Haiku 5.5 ID, pricing, retirement)
- https://www.npmjs.com/package/remotion, @remotion/captions, @anthropic-ai/sdk, googleapis (npm registry queries 2026-11-30)
- https://www.remotion.dev/docs/captions/create-tiktok-style-captions
- https://www.remotion.dev/docs/miscellaneous/linux-dependencies
- https://pypi.org/project/edge-tts/ and https://github.com/rany2/edge-tts (source: `boundary` default `SentenceBoundary`)
- https://github.com/hexgrad/kokoro (Apache-2.0)
- https://pypi.org/project/piper-tts/ (GPL-3.0-or-later)
- https://developers.google.com/youtube/v3/docs/videos/insert
- https://developers.google.com/youtube/v3/guides/uploading_a_video
- https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits
- https://developers.facebook.com/docs/instagram-platform/content-publishing/resumable-uploads/
- https://developers.tiktok.com/doc/content-posting-api-get-started and https://developers.tiktok.com/docs/en/getting-started-faq
- https://docs.github.com/en/billing/managing-billing-for-your-products/about-billing-for-github-actions
