---
phase: quick-261202-lxl
plan: 01
status: complete
subsystem: audio/tts
tags: [tts, elevenlabs, fal, edge-tts, fallback]
requires: [packages/audio TtsProvider swap point (D-06/D-07)]
provides: [FalElevenLabsProvider, synthesizeWithFallback, falCharsToTimings, TtsConfigSchema]
affects: [apps/pipeline tts command, fixtures/short45, fixtures/short75, render-bench workflow]
tech-stack:
  added: []
  patterns: [primary/fallback provider orchestration, injected fetch for network-free tests]
key-files:
  created:
    - packages/audio/src/falElevenLabs.ts
    - packages/audio/src/fallback.ts
    - packages/audio/test/fal.test.ts
    - packages/audio/test/fixtures/fal-timestamps.json
  modified:
    - packages/core/src/schemas.ts
    - packages/audio/src/{types,timing,index,edgeTts}.ts
    - apps/pipeline/src/commands/tts.ts
    - .github/workflows/render-bench.yml
    - fixtures/short45/{narration.mp3,words.json}
    - fixtures/short75/{narration.mp3,words.json}
    - docs/BRAND.md, CLAUDE.md, .planning/PROJECT.md, .planning/STATE.md, 01-CONTEXT.md
decisions:
  - "Primary TTS = ElevenLabs Brian eleven-v3 via fal.ai; edge Ryan +12% automatic fallback recorded in words.json"
  - "Phase 2 scripts should target ~680 chars for ~45s"
metrics:
  completed: 2026-12-02
  fal_generations: 2
---

# Quick 261202-lxl: ElevenLabs Brian via fal as primary TTS Summary

ElevenLabs "Brian" (fal `fal-ai/elevenlabs/tts/eleven-v3`, character timestamps folded into word timings) is now the default narration. edge-tts `en-GB-RyanNeural` +12% takes over automatically when `FAL_KEY` is missing or fal fails after p-retry, and words.json records `fallbackFrom`/`fallbackReason`.

## Results

- Tests: `pnpm vitest run` passes 53/53. Fetch is injected or stubbed, so no test calls fal.run.
- Fixtures were regenerated with fal: short45 is 49.2 s of narration (49.877 s rendered with the tail) and short75 is 83.1 s, both `provider=elevenlabs-fal`.
- I ran the fallback path by hand with `FAL_KEY` empty. It logged the fallback reason and produced `provider=edge` with `fallbackFrom=elevenlabs-fal`.
- `pnpm run smoke` passes and produces 1080x1920 h264/aac at `out/short45.mp4`. I checked the stills and the captions show punctuation correctly.
- `FAL_KEY` is set as a repo secret and passed only through the env of the render-bench "fal tts (primary)" step. ci.yml is unchanged.
- Total fal generations: 2 (short45 and short75).

## Deviations from Plan

- **[Rule 3] Typecheck:** the repo has no root tsconfig.json, so I type-checked the touched files against tsconfig.base.json using a temporary config in the scratchpad. No errors.
- **Fixture slice:** in the trimmed real fixture, no word crosses a chunk boundary. The plan allowed for this, and the split-word case is covered by a hand-written test.
- **Stills:** `pnpm run stills` needs arguments, so I called `scripts/extract-stills.sh out/short45.mp4 <scratch>` directly.
- **Fallback hygiene:** `synthesizeWithFallback` also removes the key from the fallback reason as an extra safety step.

## Self-Check: PASSED

Commits d646ed4, 76e2fdb, 79f44e4, 714fd9c, 9e0cc59 exist. All created files exist. The staged diff and the history of this change contain no key prefix.
