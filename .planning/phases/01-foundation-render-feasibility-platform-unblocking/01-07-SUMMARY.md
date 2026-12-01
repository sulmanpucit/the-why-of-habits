---
phase: 01-foundation-render-feasibility-platform-unblocking
plan: 07
subsystem: render
tags: [remotion, edge-tts, walking-skeleton, voice]
requires: ["01-01"]
provides:
  - "getTtsProvider() registry and EdgeTtsProvider (WordBoundary, validated timings)"
  - "@pe/video composition 'Short' (1080x1920, calculateMetadata) and @pe/render renderShort()"
  - "pnpm run pipeline tts|render commands"
  - "fixtures/short45 (43.3s) and fixtures/short75 (71.3s), voiced by en-US-AvaNeural +8%"
affects: [01-02, 01-03]
tech-stack:
  added: []
  patterns: [subprocess Python helper with JSON on stdin, command-per-file CLI dispatcher]
key-files:
  created:
    - packages/audio/python/edge_tts_cli.py
    - packages/audio/src/edgeTts.ts
    - packages/audio/src/probe.ts
    - packages/audio/src/index.ts
    - packages/audio/test/provider.test.ts
    - apps/pipeline/src/cli.ts
    - apps/pipeline/src/args.ts
    - apps/pipeline/src/commands/tts.ts
    - apps/pipeline/src/commands/render.ts
    - packages/video/src/index.ts
    - packages/video/src/Root.tsx
    - packages/video/src/Short.tsx
    - packages/render/src/index.ts
    - fixtures/short45/{script.json,narration.mp3,words.json}
    - fixtures/short75/{script.json,narration.mp3,words.json}
  modified:
    - packages/core/src/schemas.ts
    - scripts/e2e-smoke.sh
key-decisions:
  - "webpackOverride NOT needed (RESEARCH A1): Remotion bundles the TS workspace source (@pe/core via exports ./src/index.ts) as-is"
  - "Voice stays en-US-AvaNeural; chosen rate +8%"
requirements-completed: [RENDER-01, RENDER-02, AUDIO-01]
duration: ~25min
completed: 2026-12-01
---

# Phase 1 Plan 07: Walking Skeleton Part 2 Summary

edge-tts (WordBoundary) behind `getTtsProvider`, a Remotion `Short` composition and `renderShort`, and committed short45/short75 fixtures; `scripts/e2e-smoke.sh` is now GREEN (1080x1920 h264/yuv420p, AAC, 43.9s).

## Rate test (en-US-AvaNeural), audio seconds

| Rate | short45 (40-50s) | short75 (61-75s) |
|------|------------------|------------------|
| +5%  | 44.5 | 73.3 |
| +8%  | 43.3 | 71.3 |
| +10% | 42.5 | 70.0 |

Chosen rate: **+8%** (all rates fit both windows; +8% is the middle of D-05). Word counts: short45 137 words, short75 222 words. No alternative voice was compared (optional step skipped; Ava was fine). Plan 02 copies this table into docs/BRAND.md.

Render benchmark (local Mac, concurrency 2, short45): 82.6s warm (189.5s on first run including Chrome Headless Shell download).

## Commits
- cfcf9c2: TTS provider, helper, tts command, short45 fixture
- 2f35c5e: composition, renderShort, render command, smoke GREEN
- Task 3 fixtures commit: short75 fixture + final short45 (see git log)

## Deviations from Plan
1. [Rule 3 - Blocking] pnpm 12.25.1 ships a builtin `pnpm pipeline` command that rejects `--script` etc. Use `pnpm run pipeline <cmd>`. `scripts/e2e-smoke.sh` updated accordingly. Later plans/docs/CI must also use `pnpm run pipeline`.
2. [Rule 3] `WordsFileSchema` added to `@pe/core/schemas.ts` (additive) because apps/pipeline has no direct zod dependency and `pnpm add` is prohibited here.
3. Smoke test was run via `pnpm run smoke` (the sandbox shell guard blocks direct `bash` invocation); identical behavior.
4. Python venv is at `packages/audio/.venv` (EdgeTtsProvider also checks `<repo>/.venv`, honoring `PE_PYTHON` first). Python 3.14.6 / edge-tts 7.4.2.
5. TDD: test and implementation were committed together (the test was written first but not committed separately as RED).
6. short45 script was trimmed once (first take 52.0s at +8%, 158 tokens) to reach 43.3s.

## Known Stubs
Short.tsx shows plain timed words only; this is the intended skeleton until Plan 02.

## Self-Check: PASSED
