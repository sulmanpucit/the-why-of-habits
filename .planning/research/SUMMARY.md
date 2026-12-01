> **Scope note (2026-12-01):** v1 is YouTube Shorts only. Instagram/TikTok material below is historical research kept for a possible v2 (see PROJECT.md).

# Research Summary — Psychology Explained

**Synthesized:** 2026-11-30 from STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md
**Overall confidence:** MEDIUM (Stack MEDIUM-HIGH, Features MEDIUM, Architecture MEDIUM, Pitfalls MEDIUM)

## Executive Summary

The system is a linear, file-based staged pipeline that runs once a day on GitHub Actions. The stages are topic → script → fact-check → variation plan → TTS with word timings → two Remotion renders → QA → publish. Each stage reads and writes JSON validated with zod. A run manifest and a publish ledger, both kept on a dedicated `state` branch, provide idempotency and retry. Remotion compositions are pure functions of their props, and all randomness is seeded before rendering.

The first goal is to prove that the videos are good enough and that they render on free runners. Platform publishing comes after that, in this order: YouTube, then Instagram, then TikTok. TikTok is optional-success, with a draft-inbox or manual-upload fallback.

**Main risks and mitigations:**

| Risk | Mitigation |
|---|---|
| YouTube inauthentic-content enforcement | Structural variation (archetypes, scenes, pacing) plus a script-similarity gate |
| Pop-psychology myths and fabricated citations | Adversarial verifier, a myth denylist, and external Crossref/Semantic Scholar checks |
| Posts that silently end up private, and expired tokens | Check that each video is actually public after upload |
| The daily schedule silently stopping | A backup cron plus an external dead-man's switch |

Monetization is a 6–18 month outcome. Success for v1 means "published daily, accurate, not flagged".

## Key Stack Decisions

- **Remotion 4.0.548.** Pin every `@remotion/*` package to the exact same version, with no `^`. Use `@remotion/captions` (`createTikTokStyleCaptions`) for word-by-word captions.
- **`claude-haiku-5-5`** (not 4.5), called through `@anthropic-ai/sdk` 1.15.0 with zod structured output. Sonnet 5.5 can optionally be used for the verifier only.
- **edge-tts 7.4.2** as the primary TTS. Request `WordBoundary` explicitly, because the default is sentence-level. Whisper alignment validates the timings, and Kokoro (Apache-2.0) is the fallback engine. Avoid Piper (GPL).
- **`googleapis`** for YouTube. Use raw `fetch` for Instagram resumable upload (`rupload.facebook.com`, which needs no public URL) and for TikTok.
- **Music:** a committed CC0 music pack with a license manifest. Do not use the YouTube Audio Library.
- **Monorepo:** pnpm workspaces with these packages: core, content, audio, video, render, publishers, state. One CLI per stage lives in `apps/pipeline`.

## Table Stakes (from FEATURES.md)

- Topic backlog with dedupe
- Structured script in two lengths
- Fact-check gate with named sources
- TTS with word timings, and word-highlighted captions inside the safe zones
- Render QA gate
- Metadata per platform
- Idempotent publish ledger
- Daily cron with alerts
- Detection of tokens close to expiry
- Hook in the first 1–2 seconds and sources in the description

## Watch Out For

- Variation that is cosmetic only, such as swapping colors on one fixed template. This is the pattern YouTube cites when demonetizing.
- Uploading both cuts to YouTube, or cross-posting identical files with the same metadata.
- A Google OAuth app left in "Testing" mode, where refresh tokens expire after 7 days.
- GitHub scheduled workflows are disabled after 60 days of repo inactivity.
- Unaudited TikTok clients can only post privately, and those posts stay private even after the audit passes.
- edge-tts is unofficial and can return 403 errors from cloud IPs.
- Remotion in CI needs fonts, Chrome dependencies, enough memory, and no unseeded randomness.

## Roadmap Implications (4 phases, coarse)

1. **Foundation, Render Feasibility & Platform Unblocking.** Set up core schemas, the state package, a CI smoke render, a captioned Remotion composition, and a benchmark of a 75s render on Actions. Bootstrap OAuth with the Google consent screen set to "In production". Do a live public test upload to YouTube, set up the Meta app, and submit the TikTok audit.
2. **Content Engine & Audio (local end-to-end dry-run).**
   - Topic backlog with dedupe and a seed list, plus two-length scripts.
   - Adversarial fact-check with citation verification.
   - A TTS provider interface with Whisper alignment.
   - A variation engine with at least 4 archetypes, at least 6 scenes, a hook library and a similarity gate.
   - Metadata, render QA, and the music pack.
3. **Orchestration & YouTube Publishing.**
   - Cron with a backup schedule, a concurrency group, and the `state` branch.
   - A receipt ledger that reconciles before retrying.
   - A YouTube publisher that checks the video is public after upload.
   - Failure issues, token health checks, a dead-man's switch, the review gate, and the disclosure policy.
   - Several days of dry runs, then go live.
4. **Instagram, TikTok & Hardening.** Instagram resumable upload with R2 as a fallback, plus token rotation. A TikTok publisher with `direct-post`, `inbox` and `disabled` modes, defaulting to inbox or manual. Backlog replenishment and tuning of the variation engine.

## Research Flags

- **Needs phase research:**
  - Phase 1: the live YouTube test upload and the Remotion render benchmark.
  - Phase 2: fact-check design, whether edge-tts works from runner IPs, Kokoro timestamps, and zod 3 vs 4 with Remotion.
  - Phase 4: the TikTok audit and inbox path, and Instagram token rotation.
- **Standard patterns:** Phase 3. Only two things need checking there: the disclosure field, and whether bot commits keep the 60-day timer alive.

## Gaps & Conflicts

- **YouTube unverified-project privacy (the researchers disagree).** STACK.md read the current official docs and found that unverified projects are no longer private-locked and get 100 uploads a day. PITFALLS.md, ARCHITECTURE.md and PROJECT.md assume the old private lock and the 1,600-unit cost. **Resolve this in Phase 1** with a live `privacyStatus: "public"` test upload from a fresh project. Keep the public-visibility check either way. If the lock still applies, submit the compliance audit immediately.
- Whether TikTok's audit will pass a personal app is unknown, so plan around the inbox fallback.
- Instagram dev-mode publishing and token rotation have not been verified.
- edge-tts may be blocked from GitHub runner IPs. If it is, make Kokoro the primary TTS.
- The disclosure field names (`containsSyntheticMedia` and TikTok's AIGC field) need confirming.
- **Open Phase 1 decisions:** public or private repo, whether render and publish run as one job or two, and re-confirming the Remotion license.
