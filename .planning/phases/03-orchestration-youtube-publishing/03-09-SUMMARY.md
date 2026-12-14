---
phase: 03-orchestration-youtube-publishing
plan: 09
subsystem: ops
tags: [go-live, runbook, environments, github-actions]
requires: [03-02, 03-07, 03-08]
provides:
  - GitHub Environments youtube-review and youtube-auto (main only)
  - Repo variables PUBLISH_MODE=dry, REVIEW_GATE=on
  - Daily operations runbook and go-live ramp table
  - Proven dispatched dry daily run and verify run
affects: [03-10]
key-files:
  modified: [docs/DRY-RUN.md, docs/PLATFORM-STATUS.md]
requirements-completed: [OPS-01, OPS-02, OPS-07]
metrics:
  completed: 2026-12-14
---

# Phase 3 Plan 09: Go-live environments and dry run Summary

Phase 3 is on main with both environments and ramp variables configured, an owner runbook written, and a dispatched daily run green in dry mode with a `dry-complete` manifest on the state branch.

## Tasks

1. Runbook and ramp docs: commit 77fd340 (`docs/DRY-RUN.md` Daily operations section; `docs/PLATFORM-STATUS.md` rows and Go-live ramp table).
2. Push, environments, variables: pushed main (CI run 49190533208 success). `youtube-review` has reviewer sulmanpucit, prevent_self_review=false, branch policy main. `youtube-auto` has no reviewers, branch policy main. Variables PUBLISH_MODE=dry, REVIEW_GATE=on. Verified via gh api. Local checks: 657 vitest tests pass, actionlint clean on daily/verify/ci (only info-level shellcheck notes in legacy bench/test workflows), secret scan clean.
3. Dispatched runs, evidence commit (see git log, `docs(03-09): record first dispatched dry run`).

## Run evidence

- Dispatch 1 (today, 2026-12-14): https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49190692040 - preflight ok, render failed with exit 10: three topics (hate-asking-for-help, why-people-ghost, love-doing-things-alone) exhausted the fact-check gate (lint word-count and checker rewrite verdicts). Manifest `exhausted`, issue #1 `pipeline-failure` opened, publish skipped. This is the fact gate and 3-topic cap working as designed, not an infrastructure fault.
- Dispatch 2 (today again): https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49191713047 - preflight returned `skip: exhausted, 3-topic cap reached for today` (by design). No-op.
- Dispatch 3 with `date=2026-12-13`: https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49191795145 - success; preflight, render, sweep success, publish skipped. State branch `runs/2026-12-13/manifest.json`: mode dry, status `dry-complete`, cleared true, first topic friends-have-more-friends ok. No `ledger/` file, all 81 topics still `queued`. Issue #1 auto-resolved; open pipeline-failure issues = 0.
- verify.yml: https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49192444762 - success, silent.

## Deviations from Plan

- **Fix cycles used: 2 of 3, no code changes.** Both were re-dispatches (the second a no-op due to the exhausted-day cap). A past slot date (2026-12-13) was used so a dry manifest is not created for a future date, which would make the real scheduled run skip. Consequence: today's (2026-12-14) manifest on the state branch is `exhausted`, so today's scheduled backup cron will skip it; the next scheduled run (2026-12-15 06:17 UTC) is the first clean ramp day.
- Task 3 asked for a dry-complete manifest for "today"; evidence is for slot 2026-12-13.

## Notes for the owner

- Three topics (hate-asking-for-help, why-people-ghost, love-doing-things-alone) each now have failedAttempts=1 on the state branch; they will cool down per Phase 2 logic. Fact-gate exhaustion rate (3 of 4 topics in this session) is high and worth watching during ramp stage 1 (writer length and source-wording lint).
- Ramp stage 1 counts only scheduled days; none counted yet.

## Known Stubs

None.

## Self-Check: PASSED

Commits 77fd340 and the evidence commit exist; runbook strings present; no hc-ping URLs in docs.
