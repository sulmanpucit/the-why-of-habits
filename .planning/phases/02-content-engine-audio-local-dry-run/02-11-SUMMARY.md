---
phase: 02-content-engine-audio-local-dry-run
plan: 11
subsystem: variation engine, similarity gate, dry-run plan stage
tags: [variation, seeded-rng, similarity, hooks, loop-ending, neon]
requires: ["02-06", "02-07"]
provides:
  - "@pe/core rng.ts: hashSeed, mulberry32, pick, shuffle (pure arithmetic)"
  - "@pe/core variation.ts: VARIATION_WINDOWS, HOOK_BEAT_TYPES, choosePlan, choosePlanWithNotes ({ plan, relaxed })"
  - "@pe/content/similarity: SIMILARITY_THRESHOLDS, similarityReport, beatSequenceReport"
  - "@pe/content/hookCheck: hookMatchesPattern, firstSentence"
  - "dry-run plan stage (seeded, history-aware), similarity and variation gates (exit 11), history beatTypes/accent"
affects: ["02-09", "02-10", "02-12", "02-14", "Phase 3 publish orchestration"]
tech-stack:
  added: []
  patterns: [pure seeded planner with history windows that relax only when empty, one constants object per gate, gate issues name beat and unit positions]
key-files:
  created:
    - packages/core/src/rng.ts
    - packages/core/src/variation.ts
    - packages/core/test/variation.test.ts
    - packages/content/src/similarity.ts
    - packages/content/src/hookCheck.ts
    - packages/content/test/similarity.test.ts
    - packages/content/test/hookCheck.test.ts
    - apps/pipeline/test/variation.e2e.test.ts
  modified:
    - packages/core/src/index.ts
    - apps/pipeline/src/dryrun/stages/plan.ts
    - apps/pipeline/src/dryrun/gates/similarity.ts
    - apps/pipeline/src/dryrun/gates/variation.ts
    - apps/pipeline/src/dryrun/run.ts
    - apps/pipeline/test/gates.test.ts
key-decisions:
  - "choosePlan returns only the plan; choosePlanWithNotes returns { plan, relaxed } and the plan stage writes relaxed into plan.json only when non-empty"
  - "Accent is deterministic: NEON.accent with no previous accent, otherwise the other neon accent"
  - "Loop chance after a non-loop video is share/(1-share) = 0.43, nudged to 0.8 or 0.1 when the last 10 videos drift more than 10 points from 30%"
  - "Hook beat also avoids the previous video's heavy (3+) types when possible, so the shortlist exclusion never fights the hook beat"
  - "Beat windows filter history to records with non-empty beatTypes first (legacy and Phase 1 records are ignored, never crash)"
  - "Loop subject match compares params.subject, else params.from (transform); types without a subject match on type alone"
  - "The pacing check counts scenes (script beats) against plan.pacing.beats; variety rules count visual units"
requirements-completed: [VAR-01, VAR-02, VAR-03, VAR-04, VAR-05]
duration: ~25 min (plus one offline smoke render)
completed: 2026-12-03
---

# Phase 2 Plan 11: Variation engine (neon) Summary

Every dry run now gets a seeded, history-aware VariationPlan. It covers archetype+layout, hook pattern, hook beat, a neon accent that alternates, the music track, the loop flag, pacing, and a 10-type beat shortlist. The script is then checked two ways. The variation gate checks it against that plan and for variety inside the video. The similarity gate checks it against the last 30 scripts, both narration and beat-type sequence. Either gate sends the script back for a rewrite and exits 11 once the loop is exhausted. Recorded runs now write `beatTypes` and `accent` to history, so the next plan rotates away from them.

## Commits
- 8156c5d test(02-11): add failing tests for seeded rng and choosePlan
- ce9ad9d feat(02-11): seeded rng and history-aware choosePlan
- edbff10 test(02-11): add failing tests for similarity reports and hook check
- d712e93 feat(02-11): similarity reports and hook-pattern check
- 3e316b0 feat(02-11): plan stage, similarity and variation gates, varied consecutive runs

## Verification
- `pnpm vitest run`: 33 files and 326 tests pass. The 02-06/02-07 baseline was 26 files and 270 tests.
  - `variation.test.ts`: 15 cases, including the 40-run simulations. The loop-share case runs three seed prefixes.
  - `similarity.test.ts` (12) and `hookCheck.test.ts` (6): 18 cases.
  - `variation.e2e.test.ts`: 2 cases.
    - Three recorded runs (pets, chair, help) differ pairwise in archetype or layout. No hook pattern repeats. Hook beat, accent and the props beat-type sequence all change between consecutive runs. History has 3 records with `beatTypes` that match `props.beats`, and no palette or sceneTypes.
    - A verbatim repeat of run 1 under run 1's plan exits 11 after 3 attempts, with `similarity: trigram` issues.
    - Fresh narration over run 1's beat sequence gets `similarity: beats` and no trigram issue.
    - A loop plan passes with an open last line and a closing visual equal to the first. Closing the last line triggers a `loop ending` rewrite.
  - `dryRun.e2e.test.ts`: all 10 cases pass unchanged.
- `scripts/check-no-unseeded-random.sh`: PASS. `grep -c "node:\|Math.random"` gives 0 for both `rng.ts` and `variation.ts`. `props.ts` is untouched.
- `grep -c STUB` gives 0 for `stages/plan.ts`, `gates/similarity.ts` and `gates/variation.ts`. `trigramJaccard: 0.12` is present.
- `pnpm run smoke:dry-run`: **PASS: offline dry run** (exit 0, cleared false).
  - The offline canned script passed all five gates on attempt 1, including the real variation and similarity gates.
  - The render took 1745 s at concurrency 2. Remotion logged several "Session closed" CDP errors and restarted Chrome once.
  - This plan does not touch the render path, so the likely causes are the first Chrome download and the machine being shared with parallel worktree renders. Watch the next solo smoke run to confirm.

## Deviations from Plan
1. **[Rule 3 - Blocking] gates.test.ts.** The 02-06 case "each stub gate passes the fixture script" called the gates with `script: {}`. The real variation and similarity gates read `script.scenes`, so I changed the case to map the fixture with `scriptLlmToScript` under `fixtures/dry-run/plan.json`, and renamed it. It still asserts that every non-lint gate passes the fixture. This file is not in the plan's list.
2. **Additive API.** I added `choosePlanWithNotes` next to `choosePlan` so that `relaxed` can be returned alongside the plan. I also added two exported constants: `VARIATION_WINDOWS.shortlistRecency` (5) and `heavyUse` (3).
3. **Extra e2e case for loops.** None of the three consecutive runs drew `loop: true`. Without an extra case, the loop path in the variation gate would not be exercised end to end, so I added a loop-plan case using `planOverride`.
4. **The e2e cases for runs 4 and 5 use `planOverride` = run 1's plan.** The variation gate runs before the similarity gate. A copied script under a fresh plan would therefore be stopped by the variation gate (shortlist, hook beat) and never reach similarity. Pinning the plan isolates the similarity behavior. Both runs use `record: false`.
5. **No fixture change.** The offline canned script (`fixtures/dry-run/llm-script.json`) passes the variation gate under `fixtures/dry-run/plan.json` as it is.
6. **Worktree setup.** I ran `pnpm install --frozen-lockfile --prefer-offline`. It used the lockfile only and added no packages. The smoke render downloaded Chrome Headless Shell once in this fresh worktree.

## Notes for downstream plans
- **02-09 / 02-12:** the e2e fake writer follows the fact rules in advance:
  - 620–740 characters of narration, with no digits, years or surnames;
  - US spelling and no care words;
  - one claim with `source_index` 0, `evidence` set to the topic label, and "One study found" in beat 2.
  
  If the merged citations or fact-lint gates reject it, adjust `writeScript` in `variation.e2e.test.ts`. The fake fetch returns 404 for everything.
- **02-14:** the fake writer parses the prompt by these lines:
  - `Topic title:`
  - the `HOOK_GUIDES` text
  - `Write exactly N beats`
  - `- <type>: ` shortlist lines
  - `The first visual of beat 0 must be X.`
  - `Loop:`

  If those prompt lines change, update `parsePrompt`. The current loop prompt line says "echo the opening". The gate needs an open last line (no `. ? !`) and a last visual that repeats the first's type and subject, so the prompt should say so explicitly.
- **02-10:** `plan.json` may carry an extra `relaxed: string[]`. `ctx.plan` itself is schema-clean.
- Gate data: `ctx.gateData.variation = { types, issues }` and `ctx.gateData.similarity = { narration, beats }` (the two reports).

## Known Stubs
None. `gates/citations.ts`, `gates/checker.ts`, `stages/metadata.ts` and `stages/qa.ts` remain stubs owned by 02-09, 02-12 and 02-10.

## Threat Flags
None beyond the plan's threat model.
- T-02-11-1: history windows plus the exit-11 similarity gate.
- T-02-11-2: history is still validated with zod on load (unchanged).
- T-02-11-3: core is pure and seeded, and the plan is frozen in plan.json.
- T-02-11-4: at most 30 comparisons, with the DP capped at 400 tokens.

## TDD Gate Compliance
RED commits 8156c5d and edbff10 precede GREEN commits ce9ad9d and d712e93. Task 3 (type auto) has a single feat commit.

## Self-Check: PASSED
All 5 task commits are present in git log. Every created file exists. The full suite (326 tests) and the offline smoke pass.
