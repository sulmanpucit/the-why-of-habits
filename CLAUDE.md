<!-- GSD:project-start source:PROJECT.md -->

## Project

**Psychology Explained**

A fully automated pipeline that produces and publishes one English short-form video per day explaining the psychology behind everyday human habits — e.g. "why people push their chair in when they leave". Each video is an original, research-grounded motion-graphics short rendered with Remotion and posted to **YouTube Shorts only** (channel "The Why Of Habits", @TheWhyOfHabits; Instagram and TikTok dropped 2026-12-01). The goal is a monetizable faceless channel (Portugal-registered) that runs hands-off on free infrastructure.

**Core Value:** Every day, without human involvement, a scientifically accurate, non-templated psychology short is rendered and published — accurate and original enough that platforms keep it monetizable.

### Constraints

- **Budget**: Near zero — Claude API (~$3-6/mo Sonnet scripts + ~$1-2/mo Sonnet fact-check; Haiku was replaced as writer on 2026-12-07) + ElevenLabs via fal.ai TTS (~$2–3/mo, edge-tts free fallback); free GitHub Actions minutes
- **Tech stack**: Remotion (React/TypeScript, Node) for rendering; Claude Sonnet (claude-sonnet-5-5) for scripts (owner decision 2026-12-07); a separate Claude Sonnet call as the adversarial fact-checker; free TTS
- **Runtime**: GitHub Actions scheduled workflow — job must render + upload within free-tier limits and runner time caps
- **Cadence**: 1 video/day (one ~45s cut) — avoids content-farm signals
- **Platform APIs**: YouTube Data API v3 only. Google OAuth consent screen must be "In production" (homepage + privacy policy on GitHub Pages) before minting the refresh token
- **Policy**: Must stay clear of YouTube's inauthentic/reused content policies and platform AI-disclosure rules
- **Language**: English only

<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->

## Technology Stack

## Headline corrections to PROJECT.md assumptions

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

### LLM (script + fact-check)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| @anthropic-ai/sdk | 1.15.0 | Claude API client | Official TS SDK (npm latest). Use structured output / tool-use with a JSON schema so scripts parse deterministically |
| Model `claude-haiku-5-5` | n/a | Script drafting + claim extraction | Current Haiku; 1M context, 128K out, adaptive thinking (default effort `medium`). Cost at 1 video/day is pennies. Set `effort` explicitly; do not assume thinking can be disabled on every model (check Models API `capabilities.thinking`) |
| Model `claude-sonnet-5-5` | n/a | Adversarial fact-check (FACT-01) | Stronger, non-circular reviewer; ~$0.03/day |
| zod | pin to whatever Remotion's schema integration requires (npm latest is 4.6.7) | Validate LLM JSON and Remotion props | LOW: Remotion historically pinned zod 3.x for `calculateMetadata`/schema props; check Remotion docs before choosing 3 vs 4 |

### TTS with word timestamps

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| **edge-tts (Python)** | 7.4.2 (released 2026-11-30) | Primary voice, neural Microsoft voices, free | Actively maintained (dozens of fixes merged in the last 48h, including WebSocket early-close detection/retry and truncated-audio reporting). Supports `boundary="WordBoundary"` (**default is `SentenceBoundary`, so you must request WordBoundary explicitly**) |
| **Kokoro (`kokoro` PyPI)** | 0.9.4 (Apache-2.0, Apache weights) | Offline fallback TTS, no network dependency | Cleanly licensed for commercial use, runs on CPU in CI, immune to Microsoft IP blocking. Python `KPipeline` yields per-token output; **word timestamps not verified**, so pair with Whisper alignment |
| @remotion/install-whisper-cpp / whisper.cpp | 4.0.548 | Forced alignment of any TTS audio | Makes caption timing engine-independent; makes TTS swappable |

### Caption timing

| Approach | Use |
|----------|-----|
| edge-tts `WordBoundary` events (offset/duration in 100ns ticks; convert to ms) | Primary source, mapped into Remotion `Caption[]` (`text` with leading space, `startMs`, `endMs`, `timestampMs`, `confidence: null`) |
| whisper.cpp `tiny.en`/`base.en` via `@remotion/install-whisper-cpp` with word-level output | Fallback and for Kokoro audio; adds ~20-60s CI time (estimate) |
| `createTikTokStyleCaptions` | Group into pages and render with `white-space: pre`; highlight active token by `fromMs/toMs` |

### Music (royalty-free)

| Option | Verdict |
|--------|---------|
| **Curated CC0/own-license pack committed to the repo (~15-20 tracks) with a `licenses.json` manifest** | **Recommended.** No API, no runtime dependency, auditable. Take from CC0 sources (e.g., Free Music Archive CC0 filter) or tracks with explicit commercial licenses; store proof of license/URL per track |
| Procedurally generated ambient beds (ffmpeg/Web Audio synth in Remotion) | Good zero-risk supplement and helps anti-template variation |
| YouTube Audio Library | **Do not use.** No API; terms limit use to YouTube, not IG/TikTok redistribution |
| Pixabay Music | Usable by license, but no stable API contract and Content ID claims on re-uploaded tracks are a known issue. Only hand-pick, never auto-fetch |
| Kevin MacLeod (CC-BY) | Requires attribution in every description; automatable but adds a failure mode |

### Publishing

> **Scope (2026-12-01): YouTube Shorts only.** The Instagram and TikTok rows below are retained research for a possible v2 (PLAT-01/02) and must not be built in v1.

| Platform | Mechanism | Library | Key facts |
|----------|-----------|---------|-----------|
| YouTube Shorts | Data API v3 `videos.insert` (resumable upload) | `googleapis` 190.0.0 (or raw `fetch`) | 100 uploads/day default, 1 unit each in own bucket. Shorts = vertical, <=3 min, include `#Shorts` optional. Set `status.containsSyntheticMedia` (field exists on `videos.insert`) honestly for AI voice. Store OAuth **refresh token** in GitHub Secrets; the client exchanges it each run. Consent screen must be "In production" (7-day refresh token expiry in Testing). Use `publishAt` + `privacyStatus: private` if you want scheduled release |
| Instagram Reels | Instagram Graph API: create `REELS` container, then `media_publish` | raw `fetch` (no SDK needed) | **Primary: resumable upload straight from the runner, so no public hosting is needed:** `POST /<IG_USER_ID>/media` with `upload_type=resumable&media_type=REELS` returns container id; `POST https://rupload.facebook.com/ig-api-upload/<VER>/<CONTAINER_ID>` with headers `Authorization: OAuth <token>`, `offset: 0`, `file_size: <bytes>`; poll `status_code`; then `media_publish`. Docs say it needs Facebook Login for Business for the app. Needs Business/Creator account; long-lived token (60 days) must be refreshed on a schedule (store and rotate in a repo-persisted or Secrets-updated flow) |
| Instagram fallback hosting | `video_url` needs a publicly fetchable URL | Cloudflare R2 public bucket (free tier, no egress fee) or GitHub Release asset | Prefer R2 with delete-after-publish. GitHub Release asset URLs redirect to a signed CDN URL that Meta's fetcher may reject (unverified, LOW). Resumable upload makes this fallback rarely necessary |
| TikTok | Content Posting API `/publish/video/init/` with `FILE_UPLOAD` (chunked) | raw `fetch` | Scope `video.publish`. **Unaudited = private-only, posts stay private permanently, 5-user cap, 403 if account public.** Audit is separate from app review and reported at "several days to two weeks"; personal single-user apps may or may not pass (no confirmed reports either way). `PULL_FROM_URL` requires a verified domain, so use `FILE_UPLOAD` |
| TikTok fallbacks | (1) **Inbox/draft upload** (`/inbox/video/init/`, `video.upload` scope): the video lands in the user's TikTok drafts and a human taps Publish; works without audit per community reports (MEDIUM-LOW, verify). (2) Submit for audit with a demo video and a clear description. (3) Third-party poster (Postiz self-hosted, Blotato/Ayrshare paid tiers) which rely on their own audited apps. (4) Browser automation: **do not use**, ToS violation and ban risk | |

### Infrastructure (CI)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| GitHub Actions `ubuntu-24.04` | n/a | Scheduled daily job (`on: schedule` + `workflow_dispatch`) | Free |
| actions/checkout, setup-node, setup-python, cache | v4/v5 current majors (verify when writing workflow) | Standard | |
| Remotion Linux deps | apt list below | Chrome Headless Shell needs system libs | `libnss3 libdbus-1-3 libatk1.0-0 libasound2t64 libxrandr2 libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libgbm-dev libcups2 libcairo2 libpango-1.0-0 libatk-bridge2.0-0` (Ubuntu 24.04; use `libasound2` on 22.04). Also `ffmpeg` is bundled by Remotion but install system `ffmpeg` for loudnorm/ffprobe |
| State persistence | JSON/SQLite committed to repo by the workflow (`git commit` with `GITHUB_TOKEN`, `contents: write`) | Topic backlog, used topics, publish IDs | Simple, auditable. Use a `concurrency:` group to avoid races |
| Failure reporting | `gh issue create` on failure (`issues: write`) | Alerting | Free |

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

# Core (pin exact versions, no caret)

# Dev

# Python side (TTS)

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

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
