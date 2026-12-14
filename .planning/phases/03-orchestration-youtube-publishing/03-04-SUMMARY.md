---
phase: 03-orchestration-youtube-publishing
plan: 04
subsystem: ci-orchestration
tags: [github-actions, cron, token-health]
requires: [03-01, 03-03]
provides:
  - "decideAction pure slot decision"
  - "ops-preflight command (token health first, D-15)"
  - ".github/workflows/daily.yml preflight + render jobs"
affects: [03-06, 03-07, 03-09]
key-files:
  created:
    - apps/pipeline/src/ops/decide.ts
    - apps/pipeline/src/commands/ops-preflight.ts
    - apps/pipeline/test/decide.test.ts
    - apps/pipeline/test/preflight.test.ts
    - .github/workflows/daily.yml
key-decisions:
  - "exhausted manifest counts as complete for the backup cron (D-01 interpreted with the D-05 3-topic cap)"
  - "Raw token error text is never printed or persisted; only the classified token"
requirements-completed: [OPS-01, OPS-05]
duration: ~20 min
completed: 2026-12-14
---

# Phase 3 Plan 04: Scheduled daily workflow with token preflight Summary

`daily.yml` now runs at 06:17 UTC (primary) and 10:43 UTC (backup) plus dispatch. A preflight job checks the YouTube token (exit 16 tokenDead on invalid_grant, invalid_client or unauthorized_client) and decides skip or full; the render job runs `daily --state-push` in dry mode by default and uploads the cleared files as a 5-day artifact.

## Commits
- 86eb444 feat(03-04): token preflight and backup-cron slot decision
- feat(03-04): daily.yml scheduled preflight and render jobs (see git log)

## Verification
- Full suite: 53 files, 575 passed, 1 skipped. decide + preflight: 18 tests pass, including "backup skips exhausted day".
- `actionlint .github/workflows/daily.yml` clean. All plan greps match (crons 1 each, group pipeline-render 1, no top-level concurrency, retention-days 5, --state-push 1, inputs.date 1, no secrets in run:, permissions {} 1).
- Workflow not dispatched or pushed (first live dispatch is plan 03-09).

## Deviations from Plan
- [Rule 3] actionlint's shellcheck flagged the unquoted `$APT_LIBS` (SC2086) copied verbatim from render-bench; the step is now a block `run` with `# shellcheck disable=SC2086` (word splitting is intended). Pre-existing SC2086/SC2012 infos in render-bench.yml and yt-test-upload.yml are untouched (out of scope).
- Worktree base differed from the required base; reset to 8bce0b1 as instructed.
- No root tsconfig exists, so typecheck was not run; vitest (tsx/esbuild) passes.

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model (T-03-04-01..06 mitigated: date via env + regex twice, classified-only token errors, least-privilege permissions, secrets only in step env, job-level concurrency, first-party actions only).

## Self-Check: PASSED
- Created files exist; commit 86eb444 and the daily.yml commit present.
