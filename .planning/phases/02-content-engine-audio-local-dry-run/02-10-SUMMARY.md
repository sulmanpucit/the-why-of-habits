---
phase: 02-content-engine-audio-local-dry-run
plan: 10
subsystem: QA gate, caption measurement, dry-run QA stage
tags: [qa, ffprobe, ebur128, contrast, caption-overflow, beats, remotion, measureText]
requires: [02-06, 02-07, 02-15]
provides:
  - "@pe/qa/thresholds: QA_THRESHOLDS (maxBeatMs imported from BEAT_LIMITS)"
  - "@pe/qa/probe, @pe/qa/frames: ffprobe JSON, raw gray frame sampling, median/stddev"
  - "@pe/qa/checks/media: checkContainer, checkDuration, checkAudio, checkLoudness, checkFrame0"
  - "@pe/qa/checks/content: checkCaptions, checkBeats, checkOverflow, checkContrastTokens, checkContrastFrames, checkContrast, checkIntegrity, heuristicWidth"
  - "@pe/qa/runQa: runQa, QA_CHECK_ORDER"
  - "@pe/core CaptionMeasureSchema / CaptionMeasure; VideoProps.captionMeasure (optional)"
  - "@pe/render RenderResult { compositionProps, captionMeasure }"
  - "Short calculateMetadata: measureText caption measurement in Chrome"
  - "pipeline qa --run-dir <dir> (exit 12 on failure); dry-run QA stage uses runQa"
affects: [02-12, 02-13, 02-14, 02-16, Phase 3 daily run]
tech-stack:
  added: []
  patterns: [one thresholds object for every QA number, each check returns {id, passed, detail} and runQa guards throws into passed:false, lavfi-generated negative fixtures in os.tmpdir()]
key-files:
  created:
    - packages/qa/src/{thresholds,probe,frames,runQa}.ts
    - packages/qa/src/checks/{media,content}.ts
    - packages/qa/test/{checks,negative}.test.ts
    - apps/pipeline/src/commands/qa.ts
  modified:
    - packages/core/src/schemas.ts
    - packages/video/src/{Root.tsx,fonts.ts}
    - packages/render/src/index.ts
    - apps/pipeline/src/dryrun/stages/{qa,render}.ts
    - .github/workflows/ci.yml
    - fixtures/dry-run/llm-script.json
    - packages/content/test/lint.test.ts
key-decisions:
  - "Caption overflow uses Chrome metrics: calculateMetadata awaits the drawn font (Space Grotesk 700 on neon, Montserrat 900 on flat), calls measureText with whiteSpace pre per page and scales by 1.06 for the active-word pop. The smoke run used method measureText"
  - "The captions check compares the page tokens with props.captions only. Beat word coverage belongs to the beats check, so the two failures stay separate"
  - "The contrast frame pass treats the caption band's median gray level as the background and checks both NEON.captionText (>= 3.0) and NEON.captionDim (>= 3.0). props.palette is ignored (D-04)"
  - "Frame 0 stddev is measured on a quarter-size gray frame (270x480) for speed"
  - "pipeline qa validates --run-dir with realpath against the repo out/ and os.tmpdir() (T-02-10-2), and exits 2 on a bad dir and 12 on a QA failure"
requirements-completed: [RENDER-04, SCRIPT-03]
duration: ~75 min (including three long renders)
completed: 2026-12-03
---

# Phase 2 Plan 10: QA gate (neon) Summary

No dry run is cleared now unless its final MP4 passes ten checks:
- container
- duration, including the gap to the mix
- audio presence and dead air
- EBU R128 loudness
- caption sync
- one beat per sentence, each at most 5.5 s
- caption overflow, measured with real Chrome font metrics
- neon caption contrast, on the tokens and on sampled frames
- the hook at frame 0
- run integrity

A deliberately broken video fails the matching check, and the offline neon dry-run video passes all ten.

## Commits
- 1db54e5 feat(02-10): measure caption widths in Chrome via calculateMetadata
- 22a9716 test(02-10): failing QA tests for pure checks and lavfi negative fixtures (RED)
- 1d65cba feat(02-10): QA gate with ten checks and runQa (GREEN)
- fbf4ebf feat(02-10): wire the QA gate into the dry run, add pipeline qa, ffmpeg in CI
- f53b7ad fix(02-10): split the offline hook into two beats so the fixture passes QA

## Verification
- `pnpm vitest run` (whole repo): 40 files, 425 tests pass.
  - `packages/qa` has 40 tests: 22 in checks.test.ts and 18 in negative.test.ts (the plan asked for at least 23).
  - Every required negative case has its own test: wrong duration, no audio, quiet, loud, wrong resolution, blank frame 0, overflow, low-contrast caption colours, token-count mismatch, a beat over 5.5 s, a sentence without a beat, and props without beats.
  - There are also tests for a mix delta over 1 s, mean volume under -45 dB, a 4 s dead-air gap, a first word after 100 ms, a white caption band, two sentences in one beat, an unknown beat type, an edge voice with no logged fallback, and runQa failing closed on a missing file.
- The good-path test ran (it was not skipped) on the smoke video and passed all ten checks:

| Check | Result |
| --- | --- |
| container | PASS: 1080x1920 h264 yuv420p 30 fps |
| duration | PASS: 41.07 s, mix 41.10 s |
| audio | PASS: aac, mean_volume -17.5 dB, no dead air |
| loudness | PASS: -14.0 LUFS, TP -1.9 dBTP |
| captions | PASS: 51 pages, 118 tokens, last ends 39670 ms |
| beats | PASS: 14 beats, longest 4564 ms |
| overflow | PASS: measureText, widest page 5 at 799.7 px <= 840 px |
| contrast | PASS: tokens text 14.68 / dim 3.30; 20 frames, worst text 18.88, worst dim 3.48, 0 low |
| frame0 | PASS: stddev 27.5, first word at 0 ms |
| integrity | PASS: voice fixture via fixture |

- **Caption measurement:** `measureText` ran in Chrome. Both smoke runs logged `caption measure: measureText`, and props.json holds `{"method":"measureText","maxWidthPx":799.7,"overflowPages":[],"widestPageIndex":5}`. The heuristic fallback was not used.
- `pnpm run smoke:dry-run` with real QA printed **PASS: offline dry run** and `dry-run: QA passed: 10 checks`. run.json shows qaPassed true, exitCode 0 and cleared false. The render took 725 s at concurrency 2 on a shared machine.
- `pnpm run pipeline qa --run-dir out/dry-run-smoke/runs/2026-12-03-pushing-your-chair-in` passed all ten checks and exited 0.
- **Corrupted copy:** I copied the run dir to `out/qa-neg/` and replaced video.mp4 with a 10 s lavfi testsrc2 + sine clip. `pipeline qa --run-dir out/qa-neg` **exited 12**, with failures on duration (10.00 s, 31.10 s from the mix), loudness (-22.0 LUFS), captions (last caption at 39670 ms, after the 10000 ms video) and contrast (5/5 frames low).
- `pipeline qa --run-dir packages` exited 2 ("must be inside .../out or the OS temp dir").
- `pnpm run smoke` (Phase 1 flat path): **PASS**. out/short45.mp4 is 1080x1920 h264/yuv420p with aac audio and runs 49.88 s. The render took 309 s, and the flat path's calculateMetadata measured captions with Montserrat.
- Acceptance greps:
  - `measureText` appears in Root.tsx.
  - `QA_THRESHOLDS` appears in thresholds.ts.
  - `grep -rn "4\.5\|-14\b" packages/qa/src/checks` finds nothing (it also finds no 1920).
  - `grep -c STUB apps/pipeline/src/dryrun/stages/qa.ts` gives 0.
  - ci.yml runs `sudo apt-get update && sudo apt-get install -y ffmpeg` before `pnpm vitest run`.
- `check-no-unseeded-random.sh`, `check-remotion-pins.mjs` and `secret-scan.sh` all pass. The changed files typecheck with no errors; I used a scratch tsconfig and then deleted it.

## Deviations from Plan
1. **[Rule 1 - Bug] The offline fixture broke D-02, and the new beats check caught it.** On the first smoke video, real QA failed only on beats: beat 0, "Nobody asked you to push your chair in. You did anyway. Why?", lasted 5613 ms. That is 4.7 s of speech plus a 0.9 s pause at the scene boundary, against a 5500 ms limit. I did not lower the threshold. Instead I changed only the punctuation of the hook in `fixtures/dry-run/llm-script.json` to "...chair in. You did anyway, why?". splitBeats now makes two units of 9 and 4 words, and the second gets an `eye` (watch) visual. The word count is unchanged at 118, so the committed fixture audio and words.json still align, and no TTS run was needed. The re-rendered video has 14 beats, the longest 4564 ms. Commit f53b7ad.
2. **[Rule 3 - Blocking] lint.test.ts (02-07 file, outside this plan's list).** Its adjacent-type case assumed the hook's last visual was object-action. It now checks that "beat 0 visual 1 and beat 1 visual 0 are both eye". The test still checks the same rule.
3. **fonts.ts** now exports the Montserrat `loadFont` handle as `montserrat`, so the flat path can wait for it before measuring. The plan allowed this ("export it from fonts.ts if needed").
4. **Extra threshold keys.** `audioCodec`, `silenceNoiseDb` (-50, used for dead air), `heuristicCharW` and `heuristicMargin` sit in QA_THRESHOLDS next to the plan's keys, so the checks hard-code no numbers.
5. **`checkContrast` = token pass + frame pass.** Both sub-checks are also exported for tests. runQa reports them as one `contrast` result.
6. **Background.tsx was not changed.** The frame pass passed on the first try: worst dim contrast was 3.48, against a minimum of 3.0.
7. **Housekeeping.** My first scratch tsc run (a tsconfig that did not apply noEmit) wrote 29 `.js` files next to the sources. All were untracked and were deleted at once. None were committed, and the smoke bundle was built before they appeared.

## Notes for downstream plans
- **Live-run risk (02-12/02-14, Phase 3).** The beat span runs to the next beat's start, so it includes the pause at a scene boundary (about 0.9 s with Ryan). A long last unit in a scene (12-14 words) can pass lint and still go over 5.5 s, and QA then exits 12 with no rewrite loop. Possible fixes:
  - lower `maxUnitWords` for the last unit of a scene;
  - add a post-TTS beat-duration pre-check that sends the script back for a rewrite before render.
- Thresholds to tune after the first live cuts: the frame0 stddev of 6 (the neon frame 0 measured 27.5) and the dim frame contrast of 3.0 (the neon video measured 3.48 at worst, so the margin is thin).
- `RenderFn` in the dry-run types already allowed `{ captionMeasure?: unknown }`. The render stage validates it with `CaptionMeasureSchema` before it rewrites props.json.

## Known Stubs
None. `stages/qa.ts` is no longer a stub.

## Threat Flags
None beyond the plan's threat model.
- T-02-10-1: all ffmpeg/ffprobe calls spawn with argument arrays.
- T-02-10-2: `--run-dir` goes through realpath and must sit under out/ or the OS temp dir.
- T-02-10-3: runQa turns any thrown check into passed:false, and a failure means exit 12 and cleared false.

## TDD Gate Compliance
RED commit 22a9716 comes before GREEN commit 1d65cba. Tasks 1 and 3 (type auto) each have a single feat commit.

## Self-Check: PASSED
- Commits 1db54e5, 22a9716, 1d65cba, fbf4ebf and f53b7ad are on worktree-agent-a8a4316e6550f61cd.
- Every created file exists: the 6 qa sources, 2 qa tests and commands/qa.ts.
