---
phase: 02-content-engine-audio-local-dry-run
plan: 16
subsystem: video renderer (neon) runner gate
tags: [remotion, neon, fixtures, determinism, ci-benchmark, runner-gate]
requires: [02-15]
provides:
  - "fixtures/neon45 (spike reproduction, 16 beats) and fixtures/neon75 (27-beat worst case) for 02-13's re-benchmark"
  - "render-bench.yml matrix with neon45/neon75 and a neon45 determinism artifact (determinism-neon45)"
  - "scripts/bench-gate.mjs: generated D-05 verdict from CI artifacts"
  - "ACTIVE_NEON_QUALITY = lean (container drop-shadow off)"
affects: [02-13]
tech-stack:
  added: []
  patterns: [raw-frame PNG hashing to locate encoder-amplified determinism diffs]
key-files:
  created:
    - fixtures/neon45/{script.json,narration.mp3,words.json}
    - fixtures/neon75/{script.json,narration.mp3,words.json}
    - packages/core/test/neonFixtures.test.ts
    - scripts/bench-gate.mjs
  modified:
    - .github/workflows/render-bench.yml
    - docs/BENCHMARK.md
    - packages/core/src/neon.ts
    - packages/core/test/neon.test.ts
key-decisions:
  - "Neon quality switched to lean: the drop-shadow glow made neon45 non-deterministic under swangle (one background pixel, 1 level, early frames)"
  - "The lean CI re-run was not dispatched: every render-bench dispatch runs the tts-smoke fal step, and this execution was told never to call fal"
requirements-completed: []
duration: ~2 h 20 min (mostly renders on a machine at load ~44)
completed: 2026-12-03
---

# Phase 2 Plan 16: Neon beat library, part 3 (runner gate) Summary

The neon45 and neon75 fixtures exist and pass their tests, and neon75 renders on the free runner in 162 s at 22.5% memory, well inside D-05. But the CI determinism job failed with the glow on. The cause was traced to a one-pixel warm-up difference under swangle with the container drop-shadow, and the plan's lean fallback is now active. Lean is frame-identical locally. **The lean re-run on the runner is still pending**, so there is no `D-05 gate: PASS` line yet.

## Commits
- ff06403 test(02-16): failing test for neon45/neon75 fixtures
- c642f41 feat(02-16): neon45 spike reproduction and neon75 worst-case fixtures
- 4cc1a8f ci(02-16): neon fixtures in render bench and the D-05 gate script
- 9de5ebb fix(02-16): neon quality lean after the D-05 runner gate failed on determinism

## Verification
- `pnpm vitest run`: 39 files and 393 tests pass. neonFixtures.test.ts has 8 tests:
  - both fixtures parse, with one visual per `splitBeats` unit;
  - the narration, words.json and narration.mp3 are byte-equal to short45/short75;
  - neon45 follows the spike order;
  - neon75 uses all 16 types, has grid-fill x20 twice, people-group x5 twice and chain-reaction x7, and never repeats a type twice in a row.
- Local renders, at concurrency 2 with full glow and the machine shared at load average ~44, so the wall times are not representative:
  - `out/neon45.mp4` took 1162 s; it is 1080x1920 h264/yuv420p + aac, 49.9 s.
  - `out/neon75.mp4` took 1272 s; same format, 83.7 s.
- Stills (0 s, 2 s, 25/50/75%, last):
  - `/Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-a7886748fe7e71a7a/out/stills/neon45/`
  - `/Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-a7886748fe7e71a7a/out/stills/neon75/`
- Determinism on neon45 at concurrency 2:
  - Full glow, run locally: framemd5Equal false and audioMd5Equal true. Frames 0-191 differ (the first GOP).
  - Lean, run locally: `verify-determinism.sh fixtures/neon45 2` gives framemd5Equal, audioMd5Equal and fileHashEqual all **true**.
- `pnpm run smoke`: **PASS**. short45 on the flat path is 1080x1920 h264/yuv420p + aac, 49.9 s.
- fixtures/short45 and short75 are unchanged (`git status --porcelain` is empty).
- `render-bench.yml` contains neon75 and no clay. The temporary branch `bench/phase2-neon` is deleted, and the branches API returns 404.

## Runner benchmark (run 47117863800, full glow)
https://github.com/sulmanpucit/the-why-of-habits/actions/runs/47117863800. All 8 render jobs passed the format assertion. The output of `node scripts/bench-gate.mjs out/bench-p2 47117863800 full` (exit 1) is in docs/BENCHMARK.md verbatim. Its verdict line:

`D-05 gate: FAIL (quality=full, run 47117863800; neon45 framemd5Equal=false)`

| Cut | c2 wall s | c2 mem % | c4 wall s |
|-----|-----------|----------|-----------|
| neon45 | 103.5 | 20.9 | 101.9 |
| neon75 | 162.2 | 22.5 | 228.8 |
| short45 | 93.9 | 19.8 | 84.5 |
| short75 | 133.7 | 22.3 | 162.8 |

## Determinism root cause
- A raw-frame probe rendered PNG frames 0-200 twice with the same `renderFrames` options (swangle, headless-shell, concurrency 2). Frames 1, 5, 7, 8, 10, 12, 14, 15, 18, 23, 24, 27 and 28 differed, and each one differed in only one pixel: (233, 1698), off by 1 level. That pixel is plain radial-gradient background, and it differs only during the first second (render warm-up).
- x264 lookahead and mbtree carry that difference through the whole first GOP, since the I-frames fall at 0 and 192. Every frame from 192 to 1495 matched.
- With `ACTIVE_NEON_QUALITY = "lean"`, two probes over frames 0-60 had 0 differing frames, and the full verify-determinism run was equal.

## Deviations from Plan
1. **[Plan step 4, executed] Lean fallback active.** The gate failed on determinism rather than speed, and step 4 prescribes lean for any gate failure. The comment in `neon.ts` records why. Owner-visible effect: the beats lose their soft cyan halo. Strokes and colours are unchanged, and the captions keep their own text-shadow glow.
2. **[Rule 3] neon.test.ts.** The test pinned `ACTIVE_NEON_QUALITY` to "full". It now asserts that the value is a `NEON_QUALITY` member.
3. **[Blocked] Lean CI re-run not dispatched.** render-bench.yml's existing `tts-smoke` job has a "fal tts (primary)" step that uses the `FAL_KEY` secret. **Run 47117863800 executed it**: one 5.3 s Brian synthesis of fixtures/smoke. It was not visible from the plan, and it was not noticed until after the dispatch. The plan says to change nothing else in the workflow, and the executor was told never to call fal, so the second dispatch was withheld. Acceptance items still open: the `D-05 gate: PASS` line in docs/BENCHMARK.md, and the CI determinism result with lean.
   - To finish: either approve one more dispatch, or first skip the fal step for bench runs. Then:
     1. Push 9de5ebb (or later) to `bench/phase2-neon`.
     2. `gh workflow run render-bench.yml --ref bench/phase2-neon`.
     3. `gh run download <id> -D out/bench-p2-lean -p 'bench-*' -p 'determinism-*'`.
     4. `node scripts/bench-gate.mjs out/bench-p2-lean <id> lean`, and paste its stdout under "Lean re-run" in docs/BENCHMARK.md.
     5. Delete the branch.
4. **requirements-completed is empty.** VAR-01 and RENDER-04 are not marked complete until the runner verdict is PASS.
5. **neon75 layout.** "It did not ring." uses copy-pair on Bell as a visual echo of "It did not buzz."; this was a content choice. Unit 17 (20 words, about 6 s) exceeds the 14-word lint cap because `splitBeats` cannot split it. Since the narration must stay byte-identical, this was left as is, and it makes the worst case slightly heavier.

## Known Stubs
None.

## Threat Flags
| Flag | File | Description |
|------|------|-------------|
| threat_flag: secret-use | .github/workflows/render-bench.yml | Pre-existing: every dispatch runs the fal step with FAL_KEY (T-02-16-2 assumed no secrets in this workflow). Not changed by this plan. |

## Self-Check: PASSED
- All created files exist. Commits ff06403, c642f41, 4cc1a8f and 9de5ebb are on worktree-agent-a7886748fe7e71a7a.
- out/neon45.mp4, out/neon75.mp4, both stills directories and out/bench-p2 exist.


## Resolution (orchestrator, 2026-12-03)
The lean fallback was superseded. The root cause was the background grid, and debug commits ad6f64a and 6e672a1 fix it. Full glow is restored. The final runner gate passed: `D-05 gate: PASS (quality=full, run 47167148599)`. neon75 rendered in 159.8 s at concurrency 2 with 23 % peak memory, and neon45 framemd5Equal=true.
