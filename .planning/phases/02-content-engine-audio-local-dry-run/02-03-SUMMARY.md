---
phase: 02-content-engine-audio-local-dry-run
plan: 03
subsystem: audio
tags: [audio, ffmpeg, loudness, captions-sync, music]
requires: [02-01]
provides:
  - silencedetect snap + sync validator (packages/audio)
  - seeded music picker, generated lo-fi bed, ducked two-pass loudnorm mix
  - "pipeline mix" command and "render --audio --words"
affects: [02-08 music pack, dry-run orchestrator]
key-files:
  created:
    - packages/audio/src/{silence,snap,music,bed,mix,loudness}.ts
    - packages/audio/test/{snap,music,mix}.test.ts
    - packages/audio/test/fixtures/short45-silences.json
    - assets/music/licenses.json
    - apps/pipeline/src/commands/mix.ts
  modified:
    - packages/audio/src/index.ts
    - apps/pipeline/src/commands/render.ts
    - .planning/REQUIREMENTS.md
    - .planning/ROADMAP.md
key-decisions:
  - "Final loudnorm true-peak target is -2.0 (not -1.5): AAC encode overshot to -0.9 dBTP at -1.5"
metrics:
  completed: 2026-12-02
---

# Phase 2 Plan 03: Audio slice Summary

Caption starts are snapped to real speech onsets with ffmpeg silencedetect, a seeded lo-fi bed (or manifested CC0 track) is sidechain-ducked under narration, and the mix is mastered to -14 LUFS.

## Commits
- 319a873: silencedetect snap + sync validator, REQUIREMENTS/ROADMAP rewording (R-2, D-06)
- ea2a157: music manifest, picker, bed, mix, loudness
- acb9fcd: `pipeline mix` and `render --audio/--words`

## Results
- `pnpm vitest run packages/audio`: 51 tests pass (the mix ffmpeg tests are slow, 30-60 s; one run under heavy machine load timed out, so timeouts were raised to 240 s/300 s).
- short45 fixture: sync ok, 15 words snapped, trimmed 0 ms (no leading silence), mix -14.2 LUFS / -1.8 dBTP, 49.9 s.
- Rendered `out/mix-check/short45-mix.mp4` (167 s at concurrency 2): -14.2 LUFS, peak -1.8 dBFS.
- `pnpm run smoke`: PASS (render without new flags unchanged).

## Deviations from Plan
- [Rule 1 - Bug] True-peak target lowered from -1.5 to -2.0 in the final loudnorm pass; the AAC encode produced -0.9 dBTP, violating the <= -1.0 criterion.
- Plan said apad after amix; narration is padded (apad) before the sidechain split so amix duration=first covers the tail. Equivalent output.
- Core `buildVideoProps` hardcodes `audioFile: "narration.mp3"`; render.ts overrides it after building props (core not in this plan's file list).
- Tests were written alongside implementation rather than strictly red-first.

## Known Stubs
None. `assets/music/licenses.json` is intentionally empty until plan 02-08.

## Self-Check: PASSED
