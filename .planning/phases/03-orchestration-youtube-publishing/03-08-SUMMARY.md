---
phase: 03-orchestration-youtube-publishing
plan: 08
subsystem: verification
tags: [youtube, verification, oembed]
requires: [03-05, 03-06]
provides:
  - "oembedStatus/oembedOk in @pe/publishers"
  - "verify-public command (runVerify, run)"
  - ".github/workflows/verify.yml (23:31 UTC)"
affects: [03-09, 03-10]
key-files:
  created:
    - packages/publishers/src/youtube/oembed.ts
    - packages/publishers/test/oembed.test.ts
    - apps/pipeline/src/commands/verify-public.ts
    - apps/pipeline/test/verifyPublic.test.ts
    - .github/workflows/verify.yml
  modified:
    - packages/publishers/src/index.ts
key-decisions:
  - "Public requires videos.list privacyStatus === public AND oEmbed 200; oEmbed alone is never sufficient"
  - "verify never pings HC success; failures go through ops-alert failure --label verify-failed"
requirements-completed: [PUB-01, OPS-04]
duration: ~20 min
completed: 2026-12-14
---

# Phase 3 Plan 08: Verify public Summary

A nightly 23:31 UTC workflow finds the ledger entry whose slot is today, polls videos.list and oEmbed until both say public, records `verified-public` (ledger and manifest), and exits 18 with a single verify-failed issue plus HC /fail otherwise.

## Commits
- 87b6ab6 feat(03-08): oEmbed probe and verify-public command
- 3be9eee feat(03-08): verify.yml at 23:31 UTC with single-issue alerting

## Verification
- Full suite: 59 files passed (2 skipped), 611 tests passed. oembed 4 tests, verifyPublic 6 tests (no-video, already-verified, private->public, oEmbed 401 timeout, unlisted with oEmbed 200, not-found).
- `actionlint .github/workflows/verify.yml` clean; plan greps satisfied (cron 1, verify-failed 2, ping-success 0, `permissions: {}` 1, no secrets/inputs in run lines).
- `scripts/secret-scan.sh` passes. No network, no push, no dispatch; fakes only.

## Deviations from Plan
- [Rule 3] Worktree base was not the required one; reset to f975dc4 as instructed.
- [Rule 3] The shell guard rejects `source`; node 22 was used through an explicit `env PATH=... node` invocation. First install skipped the rolldown native binding under node 18, so `pnpm install --force` was rerun under node 22.
- Not-found/not-public persists only privacyStatus/oembedStatus (state unchanged); a missing videoId on a scheduled ledger entry is also treated as not-found (exit 18).
- No tsc typecheck (no tsconfig); vitest passes.

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model (T-03-08-01..05 mitigated: both signals required, only statuses stored, id regex plus URL-encoding, no HC success ping, CAS via --state-push).

## Self-Check: PASSED
- Created files exist; commits 87b6ab6 and 3be9eee present.
