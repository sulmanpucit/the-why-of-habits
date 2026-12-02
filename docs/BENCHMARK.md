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
