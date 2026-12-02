---
phase: 02-content-engine-audio-local-dry-run
plan: 01
subsystem: contracts, dependencies, acceptance test
tags: [dry-run, contracts, e2e, mvp, remotion]
requires: []
provides:
  - RED dry-run e2e test (gated by PE_E2E_PENDING) and offline smoke script
  - Offline chair-topic fixtures (LLM outputs, plan, edge TTS audio, Crossref records)
  - All Phase 2 npm deps pinned exactly; @pe/content and @pe/qa scaffolds
  - "@pe/core contracts: plan, llmSchemas, contracts, text; back-compatible schema fields"
affects: [02-02, 02-03, 02-04, 02-05, 02-06]
tech-stack:
  added: ["@remotion/three 4.0.548", "@remotion/layout-utils 4.0.548", "three 0.187.0", "@react-three/fiber 9.8.2", "@types/three 0.187.0", "@anthropic-ai/sdk 1.16.0", "p-retry 9.0.0"]
  patterns: [subpath-only package exports, pending-gated RED test]
key-files:
  created:
    - apps/pipeline/test/dryRun.e2e.test.ts
    - apps/pipeline/src/dryrun/types.ts
    - scripts/dry-run-smoke.sh
    - fixtures/dry-run/
    - packages/content/package.json
    - packages/qa/package.json
    - packages/core/src/plan.ts
    - packages/core/src/llmSchemas.ts
    - packages/core/src/contracts.ts
    - packages/core/src/text.ts
    - packages/core/test/contracts.test.ts
    - packages/core/test/text.test.ts
  modified:
    - package.json
    - pnpm-lock.yaml
    - packages/video/package.json
    - packages/state/package.json
    - apps/pipeline/package.json
    - packages/core/src/schemas.ts
    - packages/core/src/props.ts
    - packages/core/src/index.ts
key-decisions:
  - "No minimumReleaseAgeExclude entry was needed: pnpm accepted @anthropic-ai/sdk@1.16.0 as is."
  - "check-remotion-pins.mjs already catches any @remotion/* not at 4.0.548; no edit required."
requirements-completed: [OPS-08, SCRIPT-01, VAR-01]
duration: ~25m
completed: 2026-12-02
---

# Phase 2 Plan 01: Dry-run acceptance test, deps and shared contracts Summary

RED e2e acceptance test for the full dry run (skipped by default via a pending gate, RED with `PE_E2E_PENDING=0`), exact-pinned Phase 2 dependencies installed once, and the shared `@pe/core` contracts the Wave 2 plans build against.

## Commits
- 5c6be7f test(02-01): RED e2e test, fixtures, smoke script, dryrun/types.ts
- 936c75e chore(02-01): pin Phase 2 deps, scaffold @pe/content and @pe/qa
- 3765982 feat(02-01): shared @pe/core contracts and text utils

## Verification
- `pnpm vitest run`: 10 files passed, 1 skipped (the e2e suite); 80 tests passed, 5 skipped.
- `PE_E2E_PENDING=0`: 4 of 5 e2e tests fail (missing `dryrun/run`); case (e) passes since `dryrun/types.ts` exists and imports no publishers.
- `pnpm install --frozen-lockfile` and `check-remotion-pins.mjs` pass; `check-no-unseeded-random.sh` passes; no `node:` imports in new core files.
- `npm view <pkg> scripts.postinstall` was empty for all six new packages.

## Deviations from Plan
None of substance. Notes:
- `data/topics.json` and `data/history.json` do not exist yet (plan 02-02); the e2e test and smoke script reference them and are skipped/RED until then.
- Fixture narration is 628 characters; edge TTS (Ryan) produced 116 words (39.0s), matching the canned token count.
- Task 3 was committed as one commit (tests and implementation together) rather than separate RED/GREEN commits.
- `tsc --noEmit` reports only the expected missing `../src/dryrun/run` import in the e2e test (CI has no tsc step).

## Known Stubs
None.

## Self-Check: PASSED
