---
phase: 02-content-engine-audio-local-dry-run
plan: 02
subsystem: state
tags: [topics, state, backlog, dedupe]
requires: ["02-01"]
provides: ["data/topics.json (81 topics)", "data/history.json", "@pe/state FileStateStore + selectNextTopic", "pipeline topic-next"]
affects: ["dry-run orchestration (later plans)"]
key-files:
  created:
    - scripts/seed-topics.mjs
    - data/topics.json
    - data/history.json
    - packages/state/src/store.ts
    - packages/state/src/select.ts
    - packages/state/test/seed.test.ts
    - packages/state/test/select.test.ts
    - packages/state/test/store.test.ts
    - apps/pipeline/src/commands/topic-next.ts
  modified:
    - packages/state/src/index.ts
requirements: [TOPIC-01, TOPIC-02, TOPIC-03]
metrics:
  completed: 2026-12-02
---

# Phase 2 Plan 02: Topic backlog and selection Summary

Seeded the owner-approved 81-topic backlog (top-10 launch order, 8 series, DOI-verified sources, US-spelled titles) and built a zod-validated atomic FileStateStore plus selectNextTopic with slug, conceptKey and Jaccard (>=0.6) dedupe, 21-day family spacing and series rotation, exposed through `pnpm run pipeline topic-next`.

## Commits
- 328e50f seed backlog
- 1f23851 store and selection
- topic-next command (third commit)

## Tests
`pnpm vitest run packages/state`: 3 files, 28 tests passing. `topic-next --date 2026-12-03` prints talk-to-pets-like-people; `--state-dir /etc` exits non-zero; no data mutation.

## Decisions
- Launch phase: lowest-order eligible topic with order <= 10 is chosen before spacing/rotation rules apply.
- Family spacing uses abs day difference < 21 days; path guard compares realpaths (macOS /var -> /private/var).
- `--topic <slug>` is also accepted by topic-next (optional, explicit-slug path of selectNextTopic).
- Disallowed `--state-dir` surfaces as a generic error (exit 1) rather than a dedicated code.

## Deviations from Plan
None - plan executed as written.

## Self-Check: PASSED
