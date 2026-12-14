---
phase: 03-orchestration-youtube-publishing
plan: 07
subsystem: ops
tags: [github-actions, review-gate, environments, publish, sweep]
requires: [03-05, 03-06]
provides:
  - decideAction with publish-only and approval-rejected
  - ops-sweep command (3-day expiry, stale rendered reset)
  - gated publish job and sweep job in daily.yml
affects: [03-08, 03-09, 03-10]
key-files:
  created:
    - apps/pipeline/src/commands/ops-sweep.ts
    - apps/pipeline/test/sweep.test.ts
  modified:
    - apps/pipeline/src/ops/decide.ts
    - apps/pipeline/test/decide.test.ts
    - apps/pipeline/src/commands/ops-preflight.ts
    - apps/pipeline/test/preflight.test.ts
    - .github/workflows/daily.yml
requirements-completed: [OPS-01, OPS-03, OPS-07]
metrics:
  completed: 2026-12-14
---

# Phase 3 Plan 07: Gated publish and approval sweeper Summary

In live mode the daily workflow now publishes through a publish job whose GitHub Environment is switched by the owner-set `REVIEW_GATE` variable (youtube-review vs youtube-auto), with a backup-cron publish-only path and a sweeper that returns stale or rejected approvals to the queue without failure records.

## Commits
- e80571b: decideAction publish-only/approval-rejected, preflight render_run_id, approval lookup, publishRunId persistence
- f533356: ops-sweep (selectExpired, classifyStaleRendered, sweep)
- 1559d7b: publish and sweep jobs in daily.yml

## Key points
- decideAction: ledger scheduled/verified-public skip; rendered+live+in-flight skip; rejection skips and marks approval-rejected; completed run with ledger null/attempting/failed-without-assert gives publish-only; assert.ok false skips. Old inputs remain valid (new fields optional, default dry).
- Preflight uses the active run `publishRunId ?? renderRunId` for status and approval (gh api .../approvals, never throws), exits 0 on rejection, and stamps publishRunId = GITHUB_RUN_ID on publish-only. `render_run_id` output is always manifest.renderRunId.
- Sweep never touches topics, history or ledger; exit 0 even if gh listing fails.
- Publish job downloads the artifact from `render_run_id` only when action is publish-only; for a fresh render it uses `github.run_id` (the preflight value could be a stale crashed run).
- No job depends on `publish` and nothing keys on its result (D-10); REVIEW_GATE is only read, never set (D-12).

## Deviations from Plan
- [Rule 1 - Bug] Artifact `run-id` is `render_run_id` only for publish-only, else `github.run_id`; using it unconditionally would have pointed a fresh run at a previous crashed run's artifact.
- `ghRunStatus` and new `ghRunApproval` are exported from ops-preflight and reused by ops-sweep (no new shared module).
- Worktree was reset to base f975dc4 at start (HEAD was behind).

## Verification
- Full suite: 60 files, 647 passed, 1 skipped. actionlint clean on daily.yml. Acceptance greps: ops-alert failure 4, actions: write 1, group: yt-publish 1, workflow-level concurrency 0, needs.publish.result 0.

## Known Stubs
None.

## Self-Check: PASSED
