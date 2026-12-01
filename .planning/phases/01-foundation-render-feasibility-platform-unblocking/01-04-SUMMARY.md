---
phase: 01-foundation-render-feasibility-platform-unblocking
plan: 04
subsystem: platform
tags: [youtube, google-oauth, gcp, github-pages, scope-change]
requires: []
provides:
  - "YouTube channel \"The Why Of Habits\" (@TheWhyOfHabits), Brand Account, channel ID UC8ELUJFtbGggTuPdx0QBE-w"
  - "GCP project why-of-habits-pipeline with YouTube Data API v3 enabled"
  - "Google Auth Platform consent: External, In production (unverified), scopes youtube.upload + youtube"
  - "Desktop OAuth client pipeline-desktop (JSON held locally by owner)"
  - "Public repo sulmanpucit/the-why-of-habits with GitHub Pages home/privacy/terms"
  - "docs/PLATFORM-SETUP.md and docs/PLATFORM-STATUS.md for YouTube-only scope"
affects: [01-03, 01-05, Phase 3 publishing]
tech-stack:
  added: [GitHub Pages (/docs, no Jekyll)]
  patterns: [Policy pages hosted from the repo's /docs folder]
key-files:
  created: [docs/index.html, docs/privacy.html, docs/terms.html, docs/site.css, docs/.nojekyll]
  modified: [docs/PLATFORM-SETUP.md, docs/PLATFORM-STATUS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md, .planning/ROADMAP.md, .planning/STATE.md, CLAUDE.md, 01-CONTEXT.md]
key-decisions:
  - "D-16: YouTube Shorts only; Instagram, TikTok and Meta dropped from v1; one ~45s cut per topic"
  - "D-17: Public repo the-why-of-habits (same name as the channel); Pages from /docs hosts the consent-screen policy URLs"
  - "D-13 outcome: Psychology Explained handles all taken; channel is The Why Of Habits (@TheWhyOfHabits)"
  - "D-15 outcome: Portugal"
requirements-completed: [PUB-05]
duration: ~1h (interactive, browser-driven)
completed: 2026-12-01
---

# Phase 1 Plan 04: Platform Unblocking Summary

YouTube publishing access is unblocked. The channel "The Why Of Habits" (@TheWhyOfHabits) exists, and the Google project's OAuth consent screen is **In production** with the two YouTube scopes. The policy pages Google requires are live on GitHub Pages. Scope was narrowed to YouTube Shorts only.

## How it ran

The owner asked the orchestrator to do the setup in Chrome instead of following the checklist by hand, so Task 2 (the human-action checkpoint) was carried out in the browser with the owner approving each terms acceptance. Task 3 (recording the states) was done inline. Task 1's checklist, committed in 31d1208, was rewritten for the YouTube-only scope.

## Accomplishments

- **YouTube channel:** a Brand Account under the owner's Google account. The handles @PsychologyExplained, @PsychologyExplainedDaily, @ThePsychologyExplained, @PsychExplainedDaily, @WhyWeDoThat and several more were taken. The owner chose to keep trying variants, and @TheWhyOfHabits was free. YouTube set the display name to match.
- **GCP:** project `why-of-habits-pipeline` with YouTube Data API v3 enabled.
- **Consent:** branding filled in with homepage, privacy and terms URLs, and authorized domain `sulmanpucit.github.io`. Data Access scopes `youtube.upload` and `youtube` are added. The app is published **In production**. It is unverified with a 100-user cap, which is fine for single-owner use, and refresh tokens do not expire after 7 days.
- **OAuth client:** Desktop client `pipeline-desktop` is created. The owner downloads the JSON from the one-time dialog.
- **Repo:** public `sulmanpucit/the-why-of-habits` was created and pushed, which pre-resolves Plan 03's D-11 step. Pages serves https://sulmanpucit.github.io/the-why-of-habits/ along with privacy.html and terms.html, all returning HTTP 200.

## Deviations

- **Scope change (D-16):** the owner dropped Instagram and TikTok. PUB-02, PUB-03 and PUB-04 moved to v2 (PLAT-01/02). Phase 4 is now "Hardening & Growth". Plans 01-03 and 01-05 carry override notes.
- **Security:** the client secret appeared in the automation session's accessibility-tree output when the OAuth client was created. It was never written to disk or git (verified by scan). Rotation was recommended to the owner.
- **Contact on policy pages:** GitHub Issues instead of an email address, to keep the owner's Gmail off a public page.

## Open items (owner)

- Download the client JSON and keep it local. Rotate the secret if that hasn't been done yet.
- In YouTube Studio: phone verification, and set Country of residence to Portugal.
- Plan 05: when minting the refresh token, choose the **The Why Of Habits** Brand Account on the account chooser.

## Self-Check: PASSED

- Secret-pattern scan over `docs/` and all tracked files: clean.
- PLATFORM-STATUS rows for country, channel and consent are filled in, and none read PENDING.
- The Pages URLs return 200.
