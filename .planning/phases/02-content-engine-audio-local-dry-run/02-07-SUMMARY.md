---
phase: 02-content-engine-audio-local-dry-run
plan: 07
subsystem: core contracts, content (script writer)
tags: [neon, beats, zod, contracts, script-schema, remotion-props]
requires: [02-01, 02-05]
provides:
  - "@pe/core beats.ts: BEAT_TYPES (16), VISUAL_SUBJECTS, BEAT_ICONS, BeatSpecSchema, LlmVisualSchema, beatFromLlm, BeatParamError, beatSpans, BEAT_LIMITS"
  - "@pe/core neon.ts: NEON (Midnight Glow), NEON_ACCENTS, NEON_QUALITY, ACTIVE_NEON_QUALITY"
  - "@pe/core text.ts: splitBeats, countWords"
  - "VariationPlan beatShortlist/hookBeat/neon accent; Script scene visuals; props.beats; HistoryRecord beatTypes/accent"
  - "ScriptLlm beats {role, narration, visuals[]}; mapScript/prompt/lint speak beats; lintBeats"
affects: [02-06, 02-09, 02-10, 02-11, 02-15, 02-16]
tech-stack:
  added: []
  patterns: [flat LLM visual -> typed discriminated union, deterministic sentence-to-beat splitter, word-cursor beat timing]
key-files:
  created:
    - packages/core/src/beats.ts
    - packages/core/src/neon.ts
    - packages/core/test/beats.test.ts
    - packages/core/test/neon.test.ts
    - packages/core/test/beatProps.test.ts
  modified:
    - packages/core/src/{text,plan,schemas,props,contracts,llmSchemas,index}.ts
    - packages/content/src/{mapScript,prompts,guides,lint}.ts
    - packages/content/test/{mapScript,lint,llm}.test.ts
    - fixtures/dry-run/{llm-script.json,plan.json,narration.mp3,words.json}
key-decisions:
  - "Scene icon (legacy field) = first visual subject that is in ICON_NAMES (not all of BEAT_ICONS), else Brain, because SceneSchema.icon is still the ICON_NAMES enum"
  - "beatSpans caps the last span at audioEndMs and forces non-decreasing starts so spans stay contiguous and non-negative"
  - "BeatParamError messages name the type, the BeatSpec param and the flat LLM field, e.g. 'transform: to (from subject2) is required but missing or a sentinel'"
  - "Writer prompt 'Beat 0 has role hook and no callout' became 'Beat 0 has role hook.': no hook title or callout overlay on the neon path (owner, 2026-12-03)"
requirements-completed: [VAR-01, SCRIPT-01, SCRIPT-04]
duration: ~30 min
completed: 2026-12-03
---

# Phase 2 Plan 07: Neon beat library, part 1 (contracts) Summary

This plan adds a typed library of 16 neon beat types in `@pe/core`, plus the fixed Midnight Glow tokens. `splitBeats` cuts narration into sentence units, and `props.beats` times one beat per unit from the TTS words. The Haiku script schema, prompt, mapping and lint now produce one validated beat per sentence and police it offline.

## Commits
- 7e3df41 test(02-07): failing tests for beat contracts, neon tokens and splitBeats
- bbfb03c feat(02-07): neon beat-type contracts, neon tokens and splitBeats
- 85a699a test(02-07): failing tests for beats in plan, script, props, history and LLM schema
- da08792 feat(02-07): wire neon beats into plan, script, props, history and LLM schema
- 7f383ea feat(02-07): script writer emits a neon beat per sentence

## Verification
- `pnpm vitest run`: 26 files passed, 1 skipped (pending e2e); 270 tests passed, 5 skipped. Baseline before the plan was 200 tests.
- New core tests: 60 tests in beats, neon and beatProps. `packages/content` has 56 tests, up from 46.
- `splitBeats` on the short45 narration returns the spike's 16 units. Beat starts match the spike `startMs` table within 1 ms. `fixtures/short45/words.json` is the Brian file, so the exact-table branch applies.
- `check-no-unseeded-random.sh` passes. There are no `node:` imports in `beats.ts` or `neon.ts`.
- Acceptance greps pass:
  - `palette` and `sceneShortlist` no longer appear in `VariationPlanSchema` or `DEFAULT_PLAN`.
  - `llmSchemas.ts` has no `scene_type` or `callout_`.
  - `git grep sceneShortlist|scene_type|callout_kind` over `packages/content/src` and `fixtures/dry-run` exits 1.
- Fixture audio was regenerated once, locally, with edge `en-GB-RyanNeural` at +12% using `pnpm run pipeline tts`, with `FAL_KEY` and `ANTHROPIC_API_KEY` unset. The result is 118 words and 40.6 s, and the narration is 644 characters.

## Deviations from Plan
1. **[Rule 1] Scene icon derivation.** The plan says to use the first `BEAT_ICONS` subject. `SceneSchema.icon` stays `z.enum(ICON_NAMES)`, so a subject such as `Trash2` would make `ScriptSchema.parse` throw. mapScript therefore picks the first subject (subject/from/to) that is in `ICON_NAMES`, else `Brain`. The neon renderer reads `visuals`, not `icon`.
2. **Fixture timing across tasks.** `fixtures/dry-run/plan.json` and `llm-script.json` were rewritten in the Task 2 commit, because core `contracts.test.ts` parses them with the new schemas. Between commits da08792 and 7f383ea the content tests were red, since mapScript and lint still used the old fields. Every test is green at 7f383ea.
3. **Concept beat has 3 units.** The fixture sentence "Tidy places can quietly signal a rule: leave it as you found it." has 13 words, so `splitBeats` splits it at the colon. The concept beat therefore has 3 visuals, and the fixture total is 13 units across 11 distinct types. `copy-pair` was added to the `plan.json` shortlist, which now has 13 types.
4. **Worktree setup.** The worktree had no `node_modules`, so `pnpm install --frozen-lockfile --prefer-offline` was run. It used the lockfile only, added no packages and left the lockfile unchanged. For the one TTS run, a temporary `.venv` symlink pointed to the main checkout's venv (edge-tts 7.4.2). It was removed afterwards and is gitignored.

## Notes for downstream plans
- The `HistoryRecord` output type now has `beatTypes: string[]` (default []). Code that builds records in TypeScript should set it; plan 02-11 owns this. There is no tsc step in CI.
- The `ScriptSchema` visuals-count issue and the mapScript error both list the units. A bad visual param reaches the loop as `[map] mapping: beat <i> visual <k>: <type>: <param> (from <field>) ...`.
- `BEAT_ICONS` names are not yet checked against lucide-react; plan 02-15 does that.

## Known Stubs
None.

## Self-Check: PASSED
