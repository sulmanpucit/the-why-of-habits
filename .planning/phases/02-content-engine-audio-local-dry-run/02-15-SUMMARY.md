---
phase: 02-content-engine-audio-local-dry-run
plan: 15
subsystem: video renderer (neon beats)
tags: [remotion, neon, motion-graphics, svg, lucide, beats]
requires: [02-06, 02-07]
provides:
  - "packages/video/src/neon: BEAT_BOX/OVER/PREROLL/HOOK_LEAD, BEAT_ICON_COMPONENTS (56 lucide icons), spike primitives + Subject/Arrow/Pill/Rays/Ripple, Background, BeatFrame, NeonShort, NeonGallery"
  - "packages/video/src/beats: BEAT_COMPONENTS for all 16 BEAT_TYPES, BEAT_EXAMPLES"
  - "Short routes props.beats to NeonShort, otherwise the flat path (clay branch removed)"
  - "fonts.ts: neonFont handle + NEON_FONT (Space Grotesk 500/700); Captions font/weight/shadow overrides"
  - "scripts/beat-stills.ts: one still per beat type into out/stills/neon/"
affects: [02-10, 02-16]
tech-stack:
  added: []
  patterns: [params-only beat components, durationInFrames-relative timing (useAt), seeded per-beat variation via random(seed:index:key), content-only hook lead]
key-files:
  created:
    - packages/video/src/neon/{layout.ts,icons.ts,prims.tsx,Background.tsx,BeatFrame.tsx,NeonShort.tsx,Gallery.tsx}
    - packages/video/src/beats/{index.ts,objects.tsx,symbols.tsx,data.tsx,examples.ts}
    - packages/video/src/scenes3d/README.md
    - packages/video/test/beats.test.ts
    - scripts/beat-stills.ts
  modified:
    - packages/video/src/{fonts.ts,Captions.tsx,Short.tsx,Root.tsx}
    - docs/BRAND.md
key-decisions:
  - "Beat timing scales with durationInFrames (useAt), so every beat's payoff lands inside a 2-5 s span instead of at the spike's fixed frame numbers"
  - "Beat 0 draws HOOK_LEAD (16) frames ahead inside its BeatFrame, because PREROLL 8 alone left frame 0 nearly empty"
  - "A non-neon props.accent falls back to NEON.accent; a seeded 25% of beats swap the two neon accents"
  - "Short is a hook-free router, so routing is unit-testable as Short(props).type"
  - "Stills go to out/stills/neon/ (orchestrator instruction), not the plan's out/stills/beats/"
requirements-completed: [VAR-01, RENDER-04]
duration: ~70 min (including three long renders)
completed: 2026-12-03
---

# Phase 2 Plan 15: Neon beat library, part 2 (renderer) Summary

`Short` now renders the neon "Midnight Glow" path whenever props carry beats. The path has a navy radial background with a drifting grid and one word-timed vector beat per sentence. Beats cross-fade over 10 frames, and captions sit in the upper third in Space Grotesk with a cyan glow. All 16 beat types draw only from their typed params. The offline dry run now produces a neon video, and the owner has one still per type.

## Commits
- 31466dd test(02-15): failing tests for neon icons, beat registry and Short routing
- 742e773 feat(02-15): neon kit, Short routing and the first 8 beat types
- b4bad8b test(02-15): failing tests for 16-of-16 beat coverage and parsing examples
- 21c594c fix(02-15): frame 0 shows the fully drawn hook beat
- 3ca8acc feat(02-15): remaining 8 beat types, gallery stills and neon brand docs

## Verification
- `pnpm vitest run`: 30 files and 299 tests pass. `packages/video` has 16 tests: icons resolve, the registry equals BEAT_TYPES, examples parse, beats are params-only, and Short routing works.
- `check-no-unseeded-random.sh` prints PASS. There is no TransitionSeries or feTurbulence under neon/ or beats/, and Short.tsx has no scenes3d, ClayStage or CaptionScrim.
- The video package typechecks with no errors (tsc run against a scratch tsconfig; the repo has no tsc step).
- `pnpm run smoke` (flat Phase 1 path): **PASS**. out/short45.mp4 is 1080x1920 h264/yuv420p + aac, 49.9 s. The 487 s render ran alongside a stills job.
- `pnpm run smoke:dry-run`: **PASS** twice, once before and once after the hook-lead fix. The final run on HEAD 3ca8acc gave exit 0, cleared false and qaPassed true. Its render took 745 s at concurrency 2 against 375 s for the first run; the machine was shared with the parallel 02-09/02-11 worktrees. Frame 0 of the final video shows the drawn table and chair under the "Nobody asked" caption. props.json has 13 beats: object-action, toggle-switch, icon-pulse, crossed-out, kinetic-word, copy-pair, grid-fill, notification-badge, chain-reaction, object-action, closing-ring, transform, crossed-out. The accent is #FF4FD8 and the layout is center-hero.
- `pnpm exec tsx scripts/beat-stills.ts` wrote 16 PNGs.
- `grep "Neon motion beats" docs/BRAND.md` matches.

## Owner artifacts
- Stills, one per type: `/Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-a7501d6975609d91d/out/stills/neon/<type>.png`, for object-action, crossed-out, eye, kinetic-word, counter, chain-reaction, people-group, copy-pair, grid-fill, icon-pulse, closing-ring, progress-bar, notification-badge, transform, timeline and toggle-switch.
- Neon dry-run video: `/Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-a7501d6975609d91d/out/dry-run-smoke/runs/2026-12-03-pushing-your-chair-in/video.mp4`

## Deviations from Plan
1. **[Rule 1 - Bug] Frame 0 hook was not drawn.** The first neon dry-run video showed only a floor line at frame 0: PREROLL 8 is shorter than the 15-frame draw-on plus stagger. I added `HOOK_LEAD = 16` in layout.ts. Beat 0's component runs that far ahead in a nested Sequence, and its BeatFrame motion is unchanged. A still of frame 0 now shows the finished table and chair. Commit 21c594c.
2. **[Rule 1 - Bug] Example label over the cap.** "Nobody watching" is 15 characters, but BEAT_LIMITS.label is 14. The new examples-parse test caught it, and the label became "Nobody looking".
3. **Stills directory.** Stills go to `out/stills/neon/` as the orchestrator asked, not the plan's `out/stills/beats/`. The script takes `--out` to override this.
4. **Hook-free Short router.** The flat path moved verbatim into an exported `FlatShort`, and `Short` became a pure router. This lets the test check `Short(props).type` without rendering.
5. **Extra primitives.** I added Arrow, Pill, Rays (with a partial-fan `span`), Ripple, ChairTable, `fitSubject`, `isGrounded`, `tint` and `beatRandom`, plus a shared `BeatProps` type in prims.tsx. All of these were needed to draw the 16 types from params.
6. **Root.tsx.** The `Short` composition now lives in a local `ShortComposition` component, and its JSX body is unchanged. `NeonGallery` sits beside it. Plan 02-10's calculateMetadata edit should merge cleanly, but check the hunk.
7. **BEAT_ICONS needed no swaps.** All 56 names resolve in lucide-react 1.85.0, so core was not edited.
8. **scripts/beat-stills.ts** opens one Chrome instance and reuses it. The first version crashed with a closed WebSocket after 3 stills when it launched a browser per still.

## Notes for downstream plans
- 02-10: caption measurement can `await neonFont.waitUntilDone()` from `packages/video/src/fonts.ts`. The caption-band shade keeps the background at or below `NEON.bg.captionBand`.
- 02-16: the only glow is the BeatFrame `filter: drop-shadow`, which `ACTIVE_NEON_QUALITY = "lean"` turns off. In-beat text stays at or below 160 viewBox units (about 144 px). The neon dry-run render took 375-745 s locally at concurrency 2 on a loaded machine, so benchmark it on the runner.

## Self-Check: PASSED
- All created files exist. Commits 31466dd, 742e773, b4bad8b, 21c594c and 3ca8acc are on worktree-agent-a7501d6975609d91d.
- out/stills/neon has 16 PNGs, and the dry-run video.mp4 exists.

## Known Stubs
None.

## Threat Flags
None. Labels render as React-escaped SVG text, icons come only from the static `BEAT_ICON_COMPONENTS` map, and there is no new network or file surface.
