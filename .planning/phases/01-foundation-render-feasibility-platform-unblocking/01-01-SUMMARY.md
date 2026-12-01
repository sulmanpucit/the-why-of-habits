---
phase: 01-foundation-render-feasibility-platform-unblocking
plan: 01
subsystem: infra
tags: [remotion, edge-tts, pnpm, walking-skeleton, zod, vitest]
requires: []
provides:
  - pnpm monorepo (7 @pe/* packages) with exact Remotion pins
  - "@pe/core schemas + pure buildVideoProps"
  - "@pe/audio TtsProvider contract + WordBoundary timing"
  - RED scripts/e2e-smoke.sh
affects: [01-07, all later phases]
tech-stack:
  added: [pnpm 12.25.1, remotion 4.0.548, zod 4.6.7, vitest 5.1.2, tsx 4.23.15, p-retry 9.0.0, typescript 5.9.3, googleapis 190.0.0, lucide-react 1.85.0, react 19.1.10]
  patterns: [TS-source workspace packages (exports ./src/index.ts), contract-first TTS provider]
key-files:
  created: [package.json, pnpm-workspace.yaml, .gitignore, scripts/check-remotion-pins.mjs, scripts/e2e-smoke.sh, packages/core/src/schemas.ts, packages/core/src/props.ts, packages/audio/src/types.ts, packages/audio/src/timing.ts]
  modified: []
key-decisions:
  - "pnpm 12.25.1 (latest) installed globally under Node 22; packageManager set to match"
  - "esbuild build script approved via allowBuilds in pnpm-workspace.yaml (needed by @remotion/bundler)"
  - "react/react-dom pinned to 19.1.10 (latest 19.1.x per npm view react@19), not 19.3.x"
requirements-completed: [RENDER-01, AUDIO-01]
duration: ~15min
completed: 2026-12-01
---

# Phase 1 Plan 01: Walking Skeleton Part 1 Summary

pnpm monorepo with exact-pinned Remotion 4.0.548, a RED ffprobe e2e smoke test, zod-based `@pe/core` schemas/`buildVideoProps`, and the `@pe/audio` TtsProvider contract with edge-tts tick/ms timing validation.

## Package legitimacy
User reply: "approved" for vitest, tsx, and p-retry (all three installed; recorded 2026-12-01). Nothing dropped. Task 1 had no files and no commit.

## Tasks
1. Package legitimacy gate: pre-resolved (approved).
2. Monorepo scaffold + RED smoke: commit 1c764c1.
3. Contracts (TDD): RED test commit b6581ab, GREEN feat commit 145f9e9. 13 tests pass.

## Verification
- `node scripts/check-remotion-pins.mjs`: OK. `pnpm install --frozen-lockfile`: OK.
- `pnpm vitest run packages/core packages/audio`: 13/13 pass.
- `pnpm run smoke`: fails (fixtures/short45 missing) as expected (RED until Plan 07).
- packages/core/src contains no `node:`/`require(` imports; edgeTts.ts and Root.tsx do not exist.

## Exported signatures (Plan 07 consumes)
- `@pe/core/schemas.ts`: `WordTimingSchema {text,startMs,endMs}`, `SceneSchema {id,narration,icon}`, `ScriptSchema {id,title,voice='en-US-AvaNeural',rate=/^[+-]\d{1,2}%$/ ='+8%',seed,accent=#rrggbb,scenes[min1]}`, `CaptionSchema {text,startMs,endMs,timestampMs|null,confidence|null}`, `VideoPropsSchema {seed,accent,fps:30,tailMs,audioFile,audioDurationMs,title,scenes[{id,icon,startMs,endMs}],captions[]}`; types `Script`, `WordTiming`, `Caption`, `VideoProps`.
- `@pe/core/props.ts`: `buildVideoProps(script: Script, words: WordTiming[], audioDurationMs: number): VideoProps` (tailMs 600, audioFile 'narration.mp3', fps 30; caption text has leading space except index 0).
- `@pe/audio/types.ts`: `WordTiming`, `TtsResult`, `TtsProvider { readonly name; synthesize({text,voice,rate,outDir}): Promise<TtsResult> }`.
- `@pe/audio/timing.ts`: `ticksToMs(t)=t/10000`, `edgeWordsToTimings(raw: {text,offsetTicks,durationTicks}[]): WordTiming[]`, `validateTimings(words, audioDurationMs): void` (throws on empty/non-monotonic/inverted/last.endMs > duration+250); also exports type `EdgeWordBoundary`.
- `getTtsProvider` is NOT created here (Plan 07).

## Deviations from Plan
1. [Rule 3 - Blocking] pnpm 12 blocked esbuild's postinstall; approved via `pnpm approve-builds esbuild` (`allowBuilds` in pnpm-workspace.yaml). Also `minimumReleaseAgeExclude: lucide-react@1.85.0` was added automatically by pnpm to satisfy its supply-chain policy.
2. [Rule 3] `.gitignore` is ignored by the user's global gitignore; force-added with `git add -f` (project file, not .planning).
3. Pin versions: typescript 5.9.3, @types/node 22.20.7, react/react-dom 19.1.10 chosen as latest of the required major lines.
4. `.venv` was not created in this plan (no Python code until Plan 07); requirements.txt only.
5. Scripts: smoke test runs via `pnpm run smoke` because shell rewrites in this environment blocked direct bash invocation; behavior identical.
6. Workspace deps (`workspace:*`) were added to package.json files by hand since `pnpm add` cannot add them without links; lockfile verified with `--frozen-lockfile`.

## Known Stubs
None (packages/state and packages/publishers are intentional empty placeholders for later phases).

## Self-Check: PASSED
