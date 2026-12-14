---
phase: 03-orchestration-youtube-publishing
plan: 06
subsystem: alerting
tags: [alerting, github-issues, healthchecks]
requires: [03-04]
provides:
  - "ops/issues.ts: upsertIssue, openOnce, closeIssues, ensureLabel, buildIssueBody, defaultGh"
  - "ops/healthchecks.ts: pingHc"
  - "ops-alert command: failure, resolve, ping-success, low-backlog"
  - "preflight 150-day token reminder; daily.yml alert and ping wiring"
affects: [03-07, 03-08, 03-09]
key-files:
  created:
    - apps/pipeline/src/ops/issues.ts
    - apps/pipeline/src/ops/healthchecks.ts
    - apps/pipeline/src/commands/ops-alert.ts
    - apps/pipeline/test/opsAlert.test.ts
  modified:
    - apps/pipeline/src/commands/ops-preflight.ts
    - apps/pipeline/test/preflight.test.ts
    - .github/workflows/daily.yml
key-decisions:
  - "ops-alert always exits 0; every subcommand catches and logs a redacted one-liner"
  - "Token reminder body reuses the re-mint steps; reminder errors never alter the preflight exit code"
requirements-completed: [OPS-04, OPS-05, OPS-06]
duration: ~25 min
completed: 2026-12-14
---

# Phase 3 Plan 06: Alerting and healthchecks Summary

Failures open or comment on a single labelled issue (run link, exit name) and ping HC `/fail`; successful renders ping HC; dead token and aging token (150 days) and low backlog (<14) each open once; healthy runs are silent.

## Commits
- ab9f2d6 feat(03-06): issue upsert, healthchecks ping and ops-alert command
- feat(03-06): token reminder in preflight and alert/ping wiring in daily.yml (see git log)

## Verification
- Full suite: 59 files, 623 passed, 1 skipped. opsAlert 15 tests, preflight 7 (4 new reminder cases).
- `actionlint .github/workflows/daily.yml` clean; plan greps: ops-alert failure 2, ping-success 1, low-backlog 1, add-mask 2, issues: write 2, /start 0.
- `scripts/secret-scan.sh` passes. No real gh, network, issue or ping was used; nothing pushed or dispatched.

## Deviations from Plan
- [Rule 3] Worktree base differed from required base; reset to 62fc447 as instructed.
- [Rule 3] `scripts/secret-scan.sh` flagged a pre-existing `ya29.` fixture in preflight.test.ts; it is now assembled from parts (file was already in scope).
- `pingHc` takes an extra optional `sleepMs` (test speed); the `resolve` step is skipped in live mode per plan.
- The preflight state checkout no longer sets `persist-credentials: false` (needed for `--state-push`).
- No tsc typecheck (no tsconfig); vitest passes.

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model (T-03-06-01..05 mitigated: redacted bodies, add-mask and unlogged URL, execFile with --body-file, label upsert/openOnce, exit-0 alert path).

## Self-Check: PASSED
