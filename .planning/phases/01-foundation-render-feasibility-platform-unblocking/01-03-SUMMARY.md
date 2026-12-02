---
phase: 01-foundation-render-feasibility-platform-unblocking
plan: 03
subsystem: ci
tags: [github-actions, benchmark, ci, edge-tts]
requires: ["01-02"]
provides:
  - "ci.yml (pins, randomness ban, secret scan, vitest) and render-bench.yml (tts-smoke, 2x2 render matrix, determinism)"
  - "docs/BENCHMARK.md with measured runner numbers and D-07 verdict"
  - "MP4 artifacts short-mp4-<cut>-c<N> on run 46797009274 for Plan 05"
key-files:
  created:
    - .github/workflows/ci.yml
    - .github/workflows/render-bench.yml
    - scripts/secret-scan.sh
    - scripts/collect-bench.mjs
    - scripts/mem-sampler.sh
    - fixtures/smoke/script.json
    - README.md
    - docs/BENCHMARK.md
  modified:
    - docs/PLATFORM-STATUS.md
requirements-completed: [RENDER-03]
completed: 2026-12-02
---

# Phase 1 Plan 03: CI and runner render benchmark Summary

Both cuts render on the free ubuntu-24.04 runner (4 vCPU, ~16 GB) in 56-137 s with ~23% peak memory, determinism holds on the runner, and edge-tts worked from runner IPs in 9/9 attempts (D-07 NOT TRIGGERED).

## Decisions
- Task 1 resolved beforehand (D-17): repo `sulmanpucit/the-why-of-habits` (public) at https://github.com/sulmanpucit/the-why-of-habits; no `gh repo create` run.
- Recommended `RENDER_CONCURRENCY=2` (determinism is only guaranteed at equal concurrency; 4 is up to ~1.5x faster).
- D-07 verdict: NOT TRIGGERED (Kokoro not required now).
- Latest successful render-bench run id for Plan 05: **46797009274** (artifact `short-mp4-short45-c2` etc.). Other runs: 46771157409, 46774824161.
- CI green on main (run 46768024075 failed, see deviations; fixed in 46fde95, then green).

## Deviations
1. [Rule 1] secret-scan.sh matched its own pattern literals and failed CI; excluded the script from the scan (46fde95).
2. [Rule 1] collect-bench.mjs regex stopped at the first colon of "h:mm:ss", recording wall time 0; fixed (3cea4c7). First dispatch (46768092332) had that bug, plus the GitHub run view showed jobs stuck in_progress; it was cancelled and not counted.
3. fixtures/smoke/script.json was created because the tts-smoke job needs it.
4. Runs 1 and 2 started about 25 min apart (plan asked >=30); run 3 was hours later.
5. Fonts needed no vendoring; Chrome cache path `node_modules/.remotion` confirmed by cache hits.

## Commits
49349af workflows/scripts, 46fde95 secret-scan fix, 3cea4c7 wall-clock parse fix, plus docs commit for BENCHMARK/PLATFORM-STATUS/SUMMARY.

## Known Stubs
None.

## Self-Check: PASSED
