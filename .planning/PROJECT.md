# Psychology Explained

## What This Is

A fully automated pipeline that produces and publishes one English short-form video per day explaining the psychology behind everyday human habits — e.g. "why people push their chair in when they leave". Each video is an original, research-grounded motion-graphics short rendered with Remotion and posted to YouTube Shorts (channel "The Why Of Habits", @TheWhyOfHabits). The goal is a monetizable faceless channel (Portugal-registered)  that runs hands-off on free infrastructure.

## Core Value

Every day, without human involvement, a scientifically accurate, non-templated psychology short is rendered and published — accurate and original enough that platforms keep it monetizable.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Topic engine: maintains a backlog of everyday-habit topics, picks the next one, and never repeats a topic
- [ ] Script generation (Claude Sonnet since 2026-12-07; originally Haiku): hook → observed habit → psychological explanation naming the real concept/study → payoff, as one ~45s Shorts cut
- [ ] Automatic fact-check pass: script claims are checked against named research; weak or myth-based claims are rejected or rewritten before render
- [ ] Anti-template variation: hooks, layouts, color accents, pacing, and scene compositions vary per video so the channel doesn't read as mass-produced
- [ ] Free TTS voiceover (edge-tts or equivalent) with word-level timings
- [ ] Remotion motion-graphics renderer: 1080×1920, animated illustrations/icons/kinetic text, word-by-word highlighted captions, consistent brand identity
- [ ] Metadata generation: title, description, hashtags for YouTube Shorts
- [ ] Auto-publish to YouTube Shorts via YouTube Data API v3
- [ ] Daily scheduled run on GitHub Actions (free tier), with secrets in GitHub Secrets and run state persisted in the repo
- [ ] Optional review gate switch (off by default) to pause auto-publish and require approval if a platform flags the channel
- [ ] Failure handling: a failed step doesn't publish a broken video; failures are reported (e.g. GitHub issue/notification)

### Out of Scope

- Long-form YouTube videos — v1 is shorts only; revisit once channel has traction (higher RPM)
- Non-English / Urdu-Hindi channels — English only for highest-paying audiences
- Stock footage and AI-generated imagery — motion graphics chosen for consistency, cost, and no licensing risk
- Paid premium TTS (ElevenLabs) and paid video generation — near-zero budget
- Analytics dashboard, sponsorship/affiliate management — monetization beyond platform payouts handled manually later
- Instagram Reels, TikTok, Facebook Reels and other platforms — YouTube Shorts only (scope decision 2026-12-01); revisit after the YouTube channel has traction
- Paid servers / VPS — GitHub Actions free tier is the runtime

## Context

Research completed 2026-11-30 (informal, pre-roadmap):

- **YouTube Shorts monetization:** YPP needs 1,000 subs + 10M Shorts views/90 days (or 4,000 watch hours/12 mo). Creator keeps 45% of allocated Shorts revenue; RPM ≈ $0.01–0.07 per 1K views. Shorts posted before accepting the Shorts Monetization Module never earn retroactively.
- **YouTube "inauthentic content" policy** (renamed July 2025): targets repetitive, mass-produced, templated content; enforced at channel level since early 2026. AI use itself is allowed — originality and value are what matter. This is the single biggest risk to a hands-off pipeline, hence the fact-check + variation requirements.
- **TikTok Creator Rewards:** only ~8 countries (US, UK, DE, FR, JP, KR, BR, MX); pays for videos >1 minute. Content Posting API forces private posts until the app passes TikTok's audit; private-period posts stay private. Personal-use apps may not pass audit.
- **Instagram:** Reels bonuses are invite-only and mostly US; monetization realistically via brand deals. Graph API supports Reels publishing (media_type=REELS) for Business/Creator accounts with ~50–100 API posts/24h.
- **YouTube Data API:** unverified API projects upload as private until Google audit — needs verification for public auto-publish.
- **Realistic money:** platform short-form payouts are small; shorts are a funnel to sponsorships, affiliate links (psychology books), long-form, and own products later.
- **Remotion:** free license for individuals/orgs ≤3 people, including automation. Renders headlessly on Linux (GitHub Actions viable).
- Accuracy matters: many viral "psychology facts" are pop-psych myths; the chair-pushing example is partly social norms/etiquette rather than one clean study.
- Accounts must be registered where the owner can verify identity, tax info, and bank details, or payouts will block.

## Constraints

- **Budget**: Near zero — Claude API (~$1-3/mo Haiku scripts + ~$1/mo Sonnet fact-check, about $0.03/day); free TTS; free GitHub Actions minutes
- **Tech stack**: Remotion (React/TypeScript, Node) for rendering; Claude Haiku (claude-haiku-5-5) for scripts; Claude Sonnet (claude-sonnet-5-5) as the independent adversarial fact-checker; free TTS
- **Runtime**: GitHub Actions scheduled workflow — job must render + upload within free-tier limits and runner time caps
- **Cadence**: 1 video/day (one cut) — avoids content-farm signals
- **Platform APIs**: YouTube Data API v3 only; Google OAuth consent screen must be "In production" before minting the refresh token
- **Policy**: Must stay clear of YouTube's inauthentic/reused content policies and platform AI-disclosure rules
- **Language**: English only

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Remotion for rendering | Code-driven React video, native word-level captions, free for ≤3 people incl. automation | — Pending |
| Motion graphics visual style | Consistent brand, no licensing issues, fully generatable in code | — Pending |
| Fully hands-off publishing (user choice, against recommended review gate) | User wants zero manual effort; mitigated with automated fact-check, variation engine, and an optional review switch | ⚠️ Revisit |
| Claude Haiku for scripts, Claude Sonnet for adversarial fact-check | Writer and checker on different models avoids circular fact-checking (Pitfall 6); checker adds ~$0.03/day | Decided 2026-12-02 (R-1) |
| Free TTS (edge-tts or similar) | Near-zero budget; provides word boundaries for captions | — Pending |
| GitHub Actions as runtime | Free, scheduled, no machine needs to stay on | — Pending |
| ~~Two cuts per topic (~45s + 61–75s)~~ One ~45s cut per topic | TikTok dropped, so the >1 min cut has no destination; Shorts perform best <60s | ✓ Decided 2026-12-01 |
| Portugal-registered YouTube channel (Brand Account under owner's Google account) | YPP is available in Portugal; owner chose PT | ✓ Decided 2026-12-01 |
| Visual direction (revised 2026-12-03): neon 2D motion-graphics beats in pure Remotion — one animated vector visual per sentence that depicts the narration (glowing cyan/magenta line art on navy grid, Space Grotesk); upper-third dim→bright captions | Owner rejected clay 3D ("hate it... no scene changes"), asked for "remotion all the way... following the scene", picked neon from spike 001 | ✓ Decided 2026-12-03 (supersedes clay, 2026-12-02) |
| 2026-12-02: Primary TTS = ElevenLabs Brian (eleven-v3) via fal.ai, edge Ryan +12% fallback | Owner auditioned samples; markedly more natural; ~$2.5/mo within budget; fallback keeps pipeline hands-off | Adopted |
| YouTube Shorts only (Instagram + TikTok dropped) | Owner decision: one platform, less approval overhead (no Meta app review, no TikTok audit) | ✓ Decided 2026-12-01 |
| English only, 1 video/day | Highest-paying audience; steady cadence avoids mass-production signals | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-01 — scope narrowed to YouTube Shorts only*
