---
phase: 02-content-engine-audio-local-dry-run
plan: 06
subsystem: dry-run orchestration, CLI
tags: [dry-run, orchestration, cli, mvp]
requires: ["02-01", "02-02", "02-03", "02-05"]
provides:
  - "runDryRun(opts, deps) orchestrator in apps/pipeline/src/dryrun (topic, plan, script loop, audio, render, QA, metadata)"
  - "buildGates(ctx): lint, variation, similarity, citations, checker (stubs for 02-09/02-11/02-12)"
  - "pipeline dry-run command with boolean --record/--offline flags; pnpm run smoke:dry-run"
  - "OfflineLlm and offlineFetch adapters"
affects: ["02-07", "02-09", "02-10", "02-11", "02-12", "02-14", "02-15", "Phase 3 publish orchestration"]
tech-stack:
  added: []
  patterns: [one stub file per later plan, stage functions timed into ctx.stageMs, path-asserted artifact writes]
key-files:
  created:
    - apps/pipeline/src/dryrun/context.ts
    - apps/pipeline/src/dryrun/artifacts.ts
    - apps/pipeline/src/dryrun/run.ts
    - apps/pipeline/src/dryrun/offline.ts
    - apps/pipeline/src/dryrun/stages/{topic,plan,script,audio,render,qa,metadata}.ts
    - apps/pipeline/src/dryrun/gates/{index,lint,citations,checker,similarity,variation}.ts
    - apps/pipeline/src/commands/dry-run.ts
    - apps/pipeline/test/gates.test.ts
    - apps/pipeline/test/args.test.ts
  modified:
    - apps/pipeline/src/dryrun/types.ts
    - apps/pipeline/src/args.ts
    - apps/pipeline/test/dryRun.e2e.test.ts
    - package.json
key-decisions:
  - "--offline with --record is a usage error (exit 2) before any work; unexpected errors exit 1"
  - "Only content failures touch state under --record: hard reject marks rejected, exhaustion calls recordFailure. Voice (13), QA (12) and crash (1) failures leave state alone"
  - "--record is applied before run.json is written, so a failed state write shows up as exit 1 / cleared false in run.json"
  - "History records use palette \"neon\" and sceneTypes [] for schema compatibility; archetype/hookPattern/layout are read generically from the plan"
  - "An unknown, blocked or hash-mismatched music track falls back to the seeded generated bed (logged) rather than failing the run"
requirements-completed: [OPS-08, AUDIO-02, AUDIO-03, META-01, SCRIPT-03]
duration: ~20 min (plus one ~6 min offline render)
completed: 2026-12-03
---

# Phase 2 Plan 06: Dry-run orchestrator Summary

`pnpm run pipeline dry-run` chains topic selection, the gated script loop, Brian -> Ryan TTS with leading-silence trim and word snap, the ducked music mix, the Remotion render, QA and YouTube metadata into `out/dry-run/<runId>/`. It never imports a publisher, writes no state unless `--record` is passed, and returns distinct exit codes. The Phase 2 acceptance test now runs unconditionally and is GREEN, and the offline smoke passes with a real mix, render and QA.

## Commits
- af98317 test(02-06): add failing tests for dry-run artifacts and gate registry
- ce23e74 feat(02-06): dry-run context, artifacts and gate registry with stubs
- 01c6181 test(02-06): run the dry-run e2e unconditionally and add failure-semantics cases
- 3779945 feat(02-06): dry-run stages and runDryRun orchestrator (e2e GREEN)
- 763f4b9 test(02-06): add failing tests for boolean CLI flags and offline adapters
- 1f96627 feat(02-06): dry-run command, boolean flags, offline adapters, smoke:dry-run

## Verification
- `pnpm vitest run`: 26 files, 221 tests pass (was 23 passed + 1 skipped / 200 + 5 skipped).
  - `dryRun.e2e.test.ts`: 10 cases, unconditional. These are the 5 originals plus hard reject, exhausted loop, offline+record (exit 2), QA failure (exit 12, metadata still written) and offline-never-cleared.
  - `gates.test.ts`: 6 cases. `args.test.ts`: 5 cases.
- No key: `dry-run --topic pushing-your-chair-in --out-root out/dry-run-nokey` with ANTHROPIC_API_KEY unset exits exactly 14 and creates no directory.
- `pnpm run smoke:dry-run`: **PASS: offline dry run**. `git diff --exit-code data/` exits 0 (R-4).
- `pnpm run smoke` (Phase 1 render): PASS, short45 at 1080x1920 h264/yuv420p + aac, 49.9 s, rendered in 149 s.
- Greps:
  - `@pe/publishers` has no matches under `apps/pipeline/src/dryrun` or in `commands/dry-run.ts`.
  - `PE_E2E_PENDING` and `skipIf` are gone from the e2e test.
  - `STUB: replaced by plan` appears 4 times in gates/ and 3 times in stages/ (plan, qa, metadata).

### Offline smoke run (run.json and artifacts)
| Field | Value |
| --- | --- |
| offline / cleared / qaPassed / exitCode | true / false / true / 0 |
| voice / provider / music | fixture / fixture / generated bed |
| stageMs | topic 5, plan 1, script 4, audio 7165, render 327416, qa 85, metadata 1 |
| Mix | -14.0 LUFS, -1.9 dBTP, 39 400 ms |
| trimmedMs / snapped / sync ok | 168 / 14 / true |
| QA (minimal) | 1080x1920, h264, yuv420p, aac, 39.40 s, caption sync ok |
| Video | out/dry-run-smoke/runs/2026-12-03-pushing-your-chair-in/video.mp4 |

The render time includes a one-time Chrome Headless Shell download (140 MB) in this fresh worktree. The run still renders the legacy clay scenes from `props.scenes`, because neon beats arrive once 02-07 and 02-15 land.

## Deviations from Plan
- **[Rule 3 - Blocking] Installed workspace dependencies in the worktree.** The worktree had no `node_modules`, so I ran `pnpm install --frozen-lockfile --prefer-offline`. It used the lockfile only (343 packages reused from the store) and added no new packages.
- **types.ts:** I added an optional `trimmedMs` to `AudioStageResult`. It is additive and every 02-01 name is unchanged. The summary and the SUMMARY metrics use it.
- **render.ts** carries no `STUB` marker. Task 2 lists only plan, qa and metadata as stage stubs, and the acceptance count is 3. Plan 02-10 can still extend render.ts.
- **args.test.ts** uses a hand-written rejecting schema instead of importing `zod`, because `@pe/pipeline` does not depend on zod directly. I did not add a dependency.
- **Hard-reject e2e case:** the gate stubs always pass, so case (f) injects a rejecting gate with `vi.doMock("../src/dryrun/gates/index")`. Once plans 02-09 and 02-12 land, this case stays valid.
- **Smoke:** no integration fixes were needed. Trim, snap, mix padding, publicDir copy and the `mix.m4a` audioFile all worked on the first run.

## Merge notes for 02-07
- The orchestrator reads only `plan.seed`, `plan.musicTrack`, `plan.pacing.beats`, `plan.loop`, `script.scenes[].narration` and `topic.*`.
  - `archetype`, `hookPattern` and `layout` are read generically for history.
  - Scripts go through `scriptLlmToScript`, and props go through `buildVideoProps`.
  - summary.md renders every plan field generically, and lists `props.beats` types when they are present.
- `toHistoryRecord` always sets `palette: "neon"` and `sceneTypes: []`, and these still parse once 02-07 makes them optional. Plan 02-11 adds `beatTypes`.
- `fixtures/dry-run/plan.json` (offline planOverride) is validated with `VariationPlanSchema`, so 02-07's fixture update flows straight through. After merging, re-run `pnpm vitest run` and `pnpm run smoke:dry-run`.

## Known Stubs
These are intentional, and each later plan replaces exactly one file:
- `gates/citations.ts`: replaced by 02-09. `gates/lint.ts` wraps baseLintGate and is extended by 02-09.
- `gates/checker.ts` and `stages/metadata.ts`: replaced by 02-12. Metadata uses topic sources marked `verified`.
- `gates/similarity.ts`, `gates/variation.ts` and `stages/plan.ts`: replaced by 02-11. Plan = DEFAULT_PLAN + seed + override.
- `stages/qa.ts`: replaced by 02-10. The minimal ffprobe QA checks format, codecs, the 30–60 s window and sync.

## Threat Flags
None beyond the plan's threat model:
- runId charset and outDir containment are enforced.
- Key presence is checked first, and values are never printed.
- TTS errors are redacted before they reach logs or artifacts.
- `cleared` requires exit 0 and not offline.

## Self-Check: PASSED
