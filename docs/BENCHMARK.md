# Render Benchmark (GitHub Actions, ubuntu-24.04, public repo)

Runner observed: 4 vCPU, ~15.7 GB RAM (nproc=4, free -m total 15701-15983). Remotion 4.0.548, 1080x1920 30fps h264. Wall time is the `pipeline render` step only (/usr/bin/time -v), excluding checkout/install. Peak sys mem is the max of a 2 s `free -m` sampler (includes Chrome children); peak RSS is /usr/bin/time's main-process figure. Scope: YouTube Shorts only (D-16); short75 (71.9 s, 2158 frames) is the worst case.

## Runs

| Run | Cut | Conc | Wall s | fps | Peak RSS MB | Peak sys mem MB (%) | MP4 MB | Run URL |
|-----|-----|------|--------|-----|-------------|---------------------|--------|---------|
| 1 | short45 | 2 | 64.4 | 20.5 | 1272 | 3148 (20%) | 7.2 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46771157409 |
| 1 | short45 | 4 | 56.4 | 23.4 | 1265 | 3498 (22%) | 7.2 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46771157409 |
| 1 | short75 | 2 | 92.8 | 23.3 | 1333 | 3183 (20%) | 11.0 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46771157409 |
| 1 | short75 | 4 | 91.7 | 23.5 | 1277 | 3277 (21%) | 10.9 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46771157409 |
| 2 | short45 | 2 | 85.4 | 15.4 | 1273 | 3185 (20%) | 7.2 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46774824161 |
| 2 | short45 | 4 | 58.6 | 22.5 | 1280 | 3268 (21%) | 7.2 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46774824161 |
| 2 | short75 | 2 | 92.7 | 23.3 | 1329 | 3438 (22%) | 11.0 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46774824161 |
| 2 | short75 | 4 | 81.5 | 26.5 | 1272 | 3205 (20%) | 10.9 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46774824161 |
| 3 | short45 | 2 | 72.3 | 18.2 | 1342 | 3383 (21%) | 7.2 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46797009274 |
| 3 | short45 | 4 | 58.0 | 22.7 | 1203 | 3118 (20%) | 7.2 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46797009274 |
| 3 | short75 | 2 | 137.1 | 15.7 | 1176 | 3029 (19%) | 11.0 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46797009274 |
| 3 | short75 | 4 | 79.5 | 27.2 | 1272 | 3568 (23%) | 10.9 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46797009274 |

All 12 render jobs succeeded and passed the ffprobe format assertion (1080x1920, h264, yuv420p, aac). Worst short75 wall time: 137 s, far under the 45 min job timeout. Peak memory never exceeded 23% of RAM. (A first dispatch, run 46768092332, was cancelled after its wall-time parser read 0 and some jobs stalled; it is not counted.)

## Recommendation

`RENDER_CONCURRENCY=2`. Concurrency 4 is up to ~1.5x faster but frames are only bit-identical at the same concurrency (01-02 finding), and determinism was verified on the runner at 2. Even at 2, the worst case is ~2.3 min, so speed is not a constraint.

## Determinism on the runner

`verify-determinism.sh fixtures/short45 2` passed in all 3 runs: framemd5Equal=true, audioMd5Equal=true, fileHashEqual=true.

## edge-tts from runner

Each run does 3 synthesis attempts 20 s apart from a GitHub-hosted runner IP.

| Run | Passed | Errors | URL |
|-----|--------|--------|-----|
| 1 | 3/3 | none | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46771157409 |
| 2 | 3/3 | none | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46774824161 |
| 3 | 3/3 | none | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46797009274 |

D-07 verdict: NOT TRIGGERED

edge-tts succeeded from runner IPs in 9/9 attempts across 3 runs (runs 1-2 about 25 min apart, run 3 hours later), so the Kokoro contingency is not required now; the fallback should still be built later as cheap insurance per project stack notes.

## Notes

- Chrome cache path (A2): `node_modules/.remotion` is correct; actions/cache hit on it (same lockfile key) in later runs.
- Fonts (A7): no timeouts observed; no vendoring needed.
- Artifacts for Plan 05: `short-mp4-short45-c2` etc. on run 46797009274 (retention 7 days).

## D-07 decision

Verdict: NOT TRIGGERED (decided 2026-12-02).

Evidence: edge-tts passed 9/9 synthesis attempts from GitHub-hosted runner IPs across three benchmark runs:
- https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46771157409 (3/3)
- https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46774824161 (3/3)
- https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46797009274 (3/3)

Action: Kokoro and Whisper alignment remain in Phase 2 (AUDIO-02/03); the edge provider is used on runners. No Kokoro code, packages, or lockfile changes were added in Phase 1.

## Phase 2: neon beats (swangle) runner benchmark

Date: 2026-12-03. Plan 02-16. Run 1: https://github.com/sulmanpucit/the-why-of-habits/actions/runs/47117863800 (branch `bench/phase2-neon`, commit 4cc1a8f, `ACTIVE_NEON_QUALITY = "full"`). The matrix now renders short45, short75, neon45 and neon75 at concurrency 2 and 4, and the determinism job also checks neon45 at concurrency 2. neon45 is the spike reproduction (16 beats, one per type). neon75 is the worst case (27 beats, every type, grid-fill x20 twice, people-group x5 twice, chain-reaction x7) on the short75 narration, which is now 83.7 s and 2511 frames of Brian audio.

The D-05 criteria: neon75 at concurrency 2 must render in 1200 s or less with peak memory at or below 75%, and neon45 must be frame-identical across two renders at concurrency 2.

### Comparison

- Performance fits easily. neon75 c2 rendered in 162 s at 22.5% peak memory, 7.4x under the wall limit. That is 1.2x the flat short75 in the same run (134 s), and below the spike's local 245 s for 50 s at concurrency 4. Phase 1 flat short75 c2 took 93-137 s on 71.9 s of audio.
- neon75 c4 (229 s) was slower than c2. Concurrency 2 stays the setting.
- Determinism failed with the glow on. One background pixel at (233, 1698) differed by 1 level in a scattered subset of frames 1-28 between two identical renders (render warm-up under swangle with the container `drop-shadow`). x264 lookahead spread that over the whole first GOP, so framemd5 differed for frames 0-191 and matched for 192-1495. This reproduced locally. With `ACTIVE_NEON_QUALITY = "lean"` (no drop-shadow), two raw-frame probes over frames 0-60 were identical, and a full local `verify-determinism.sh fixtures/neon45 2` printed framemd5Equal, audioMd5Equal and fileHashEqual all true (local macOS, not the runner). Audio md5 was equal in every run.

### Run 1 output (`node scripts/bench-gate.mjs out/bench-p2 47117863800 full`, verbatim)

| Cut | Conc | Wall s | fps | Peak sys mem MB | Peak mem % | Frames | Duration s |
|-----|------|--------|-----|-----------------|------------|--------|------------|
| neon45 | 2 | 103.53 | 14.45 | 3278 of 15701 | 20.9 | 1496 | 49.9 |
| neon45 | 4 | 101.9 | 14.68 | 3823 of 15701 | 24.3 | 1496 | 49.9 |
| neon75 | 2 | 162.19 | 15.48 | 3525 of 15701 | 22.5 | 2511 | 83.7 |
| neon75 | 4 | 228.77 | 10.98 | 3589 of 15983 | 22.5 | 2511 | 83.7 |
| short45 | 2 | 93.89 | 15.93 | 3114 of 15701 | 19.8 | 1496 | 49.9 |
| short45 | 4 | 84.52 | 17.7 | 3443 of 15701 | 21.9 | 1496 | 49.9 |
| short75 | 2 | 133.65 | 18.79 | 3506 of 15701 | 22.3 | 2511 | 83.7 |
| short75 | 4 | 162.82 | 15.42 | 3480 of 15983 | 21.8 | 2511 | 83.7 |

Determinism neon45: framemd5Equal=false audioMd5Equal=true fileHashEqual=false (concurrency 2/2)

Gate inputs: neon75 c2 wall 162.19 s (max 1200), peak mem 22.5% (max 75%), neon45 framemd5Equal=false

D-05 gate: FAIL (quality=full, run 47117863800; neon45 framemd5Equal=false)

### Lean re-run

Pending. Plan 02-16 step 4 switched `ACTIVE_NEON_QUALITY` to "lean" and asks for one more CI run. That run was not dispatched, because every render-bench dispatch also runs the `tts-smoke` job's fal (ElevenLabs) step, and this execution was told not to call fal. The verdict line for the lean run will be pasted here verbatim from `node scripts/bench-gate.mjs <dir> <runId> lean`.

## Phase 2 neon gate, final (2026-12-03, full quality, deterministic grid fix)

The cause of the earlier determinism failures was the neon background grid: lines placed between pixels, a gradient paint, and group opacity, made worse by the parallel frame capture on Linux. The grid fix is in commit ad6f64a, and full glow is restored. The tts-smoke job was cancelled because the runner apt mirror stalled; that is unrelated to rendering, and fal stays off by default.

Generated by `node scripts/bench-gate.mjs out/bench-final 47167148599 full`:

| Cut | Conc | Wall s | fps | Peak sys mem MB | Peak mem % | Frames | Duration s |
|-----|------|--------|-----|-----------------|------------|--------|------------|
| neon45 | 2 | 91.21000000000001 | 16.4 | 3282 of 15983 | 20.5 | 1496 | 49.9 |
| neon45 | 4 | 101.17 | 14.79 | 3867 of 15982 | 24.2 | 1496 | 49.9 |
| neon75 | 2 | 159.77 | 15.72 | 3614 of 15701 | 23 | 2511 | 83.7 |
| neon75 | 4 | 170.39 | 14.74 | 3593 of 15983 | 22.5 | 2511 | 83.7 |
| short75 | 2 | 140.4 | 17.88 | 3506 of 15982 | 21.9 | 2511 | 83.7 |

Determinism neon45: framemd5Equal=true audioMd5Equal=true fileHashEqual=true (concurrency 2/2)

Gate inputs: neon75 c2 wall 159.77 s (max 1200), peak mem 23% (max 75%), neon45 framemd5Equal=true

D-05 gate: PASS (quality=full, run 47167148599)

Run: https://github.com/sulmanpucit/the-why-of-habits/actions/runs/47167148599

## Phase 2 final: neon beats worst case (neon75)

Date: 2026-12-08. Run 48177083630 on branch bench/phase2-final (commit 5c1d1d5), at full quality.

**Comparison to the plan 02-16 gate (run 47167148599):**

| Run | Commit | neon75 c2 wall | Peak memory |
|---|---|---|---|
| 02-16 gate (47167148599) | | 159.77 s | 23% |
| Phase 2 final (48177083630) | 5c1d1d5 | 214.48 s | 20.1% |

- Render code is unchanged between the two runs; the difference is variance between runner hosts. Both are far inside the 1200 s cap.
- Determinism still holds: framemd5, audio and file hash are all equal.

bench-gate.mjs stdout, verbatim:

```
| Cut | Conc | Wall s | fps | Peak sys mem MB | Peak mem % | Frames | Duration s |
|-----|------|--------|-----|-----------------|------------|--------|------------|
| neon45 | 2 | 103.77000000000001 | 14.42 | 3424 of 15701 | 21.8 | 1496 | 49.9 |
| neon45 | 4 | 96.59 | 15.49 | 3401 of 15701 | 21.7 | 1496 | 49.9 |
| neon75 | 2 | 214.48 | 11.71 | 3208 of 15983 | 20.1 | 2511 | 83.7 |
| neon75 | 4 | 152.45 | 16.47 | 3677 of 15701 | 23.4 | 2511 | 83.7 |
| short45 | 2 | 113.21000000000001 | 13.21 | 3217 of 15983 | 20.1 | 1496 | 49.9 |
| short45 | 4 | 78.91 | 18.96 | 3333 of 15701 | 21.2 | 1496 | 49.9 |
| short75 | 2 | 135.04 | 18.59 | 3307 of 15701 | 21.1 | 2511 | 83.7 |
| short75 | 4 | 116.55 | 21.54 | 3571 of 15701 | 22.7 | 2511 | 83.7 |

Determinism neon45: framemd5Equal=true audioMd5Equal=true fileHashEqual=true (concurrency 2/2)

Gate inputs: neon75 c2 wall 214.48 s (max 1200), peak mem 20.1% (max 75%), neon45 framemd5Equal=true

D-05 final: PASS (quality=full, run 48177083630)
```

## Phase 2 alignment re-check (grid through the content centre)

Date: 2026-12-08. Run 48180779390 on the temporary branch bench/align-check (commit 0f777a3), after the owner-review fix that phases the grid columns through x 510 and removes the sideways beat drift. The branch was deleted afterwards.

bench-gate.mjs summary lines, verbatim:

```
Gate inputs: neon75 c2 wall 143.21 s (max 1200), peak mem 19.6% (max 75%), neon45 framemd5Equal=true

D-05 final: PASS (quality=full, run 48180779390)
```
