---
phase: 03-orchestration-youtube-publishing
plan: 01
subsystem: orchestration
tags: [orchestration, rollover, state]
requires: []
provides:
  - "@pe/core ops schemas (RunManifest, LedgerEntry, OpsState, RecordIntent, OpsResult, UploadMetadata)"
  - "dry run recordMode defer + excludeSlugs"
  - "@pe/state runState helpers"
  - "pipeline daily command (bounded rollover)"
affects: [03-02, 03-03, 03-04, 03-05, 03-06, 03-07]
tech-stack:
  added: []
  patterns: ["deferred record intent", "persist callback for state-branch CAS"]
key-files:
  created:
    - packages/core/src/ops.ts
    - packages/state/src/runState.ts
    - packages/state/test/runState.test.ts
    - apps/pipeline/src/commands/daily.ts
    - apps/pipeline/test/daily.e2e.test.ts
  modified:
    - packages/core/src/index.ts
    - packages/state/src/index.ts
    - apps/pipeline/src/dryrun/types.ts
    - apps/pipeline/src/dryrun/run.ts
    - apps/pipeline/src/dryrun/stages/topic.ts
    - apps/pipeline/src/dryrun/stages/audio.ts
key-decisions:
  - "Failure/rejected intents are applied immediately (also in dry mode); only success is deferred"
  - "DailyOptions gained an optional planOverride (test/offline hook) beyond the planned interface"
requirements-completed: [OPS-02, OPS-04]
duration: ~25 min
completed: 2026-12-13
---

# Phase 3 Plan 01: daily command with bounded topic rollover Summary

`pnpm run pipeline daily` renders today's cleared video, rolls over up to 3 topics on exits 10/11/12 (stops on 13/14/15), writes `runs/<date>/manifest.json` plus an ops result file, defers success recording to a `success-record.json`, and reports the usable-topic count.

## Commits
- eb06657 test(03-01): failing daily rollover acceptance test + Phase 3 contracts (RED)
- bbcceb9 feat(03-01): deferred recording in dry run + run-state helpers
- f6d7241 feat(03-01): daily command with bounded topic rollover (GREEN)

## Verification
- Full suite: 49 files, 542 passed, 1 skipped. Phase 2 dryRun.e2e unchanged and green.
- daily.e2e: 9 tests (A, A2, B-H) pass; runState: 7 tests pass.
- Acceptance greps: no "@pe/publishers" in daily.ts; `recordMode: "defer"` once; EXIT_CODES 16-19 present.
- Offline CLI smoke (`daily --offline` against a tmp state dir) was started, performs a real Remotion render; the manifest in "rendering" state was observed before the render finished. Not re-confirmed to completion (see below).

## Deviations from Plan
- [Rule 3] The state dir must live under the repo root or os.tmpdir() (FileStateStore guard), so the smoke used the macOS tmpdir, not /tmp. No code change.
- Added optional `planOverride` to DailyOptions so the e2e test can reuse the Phase 2 fixture plan.
- Added a usage-error exit (2) in the CLI for invalid options thrown by runDaily.

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model (T-03-01-01..04 mitigated: date regex + path containment in runState, redactSecrets extended, 3-topic cap, defer mode).

## Self-Check: PASSED
- Created files exist; commits eb06657, bbcceb9, f6d7241 present.
