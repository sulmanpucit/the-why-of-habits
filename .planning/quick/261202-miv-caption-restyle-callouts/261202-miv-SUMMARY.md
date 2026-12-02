---
phase: quick-261202-miv
plan: 01
status: complete
subsystem: video/overlays
tags: [captions, callouts, remotion, layout, schema]
requires: [packages/core tokens/schemas/props, packages/video Short composition]
provides: [CalloutSchema, formatCount, rectWithinCaptionBand, CALLOUT_BOX, CALLOUT_TYPE, CountUp, LabelPill, Callout]
affects: [fixtures/short45/script.json, out/short45.mp4, Phase 2 scene kit (overlay contract)]
tech-stack:
  added: []
  patterns: [overlay layers independent of the scene background, schema-driven optional per-scene callouts, locale-independent number formatting]
key-files:
  created:
    - packages/core/src/callouts.ts
    - packages/core/test/callouts.test.ts
    - packages/video/src/callouts/CountUp.tsx
    - packages/video/src/callouts/LabelPill.tsx
    - packages/video/src/callouts/Callout.tsx
  modified:
    - packages/core/src/tokens.ts
    - packages/core/src/schemas.ts
    - packages/core/src/props.ts
    - packages/core/src/captionPages.ts
    - packages/core/src/index.ts
    - packages/core/test/captionPages.test.ts
    - packages/core/test/schemas.test.ts
    - packages/video/src/Captions.tsx
    - packages/video/src/Short.tsx
    - packages/video/src/scenes/HookTitle.tsx
    - fixtures/short45/script.json
decisions:
  - "Captions are a single line in the upper third (CAPTION_BOX centerY 420, band 210..640). The spoken word is white (BRAND.text) and the other words are dim grey (BRAND.captionDim #8C93A0). There is no stroke or box behind the words."
  - "Callouts are an optional scene.callout union (count | pill) rendered in the callout band (top 1240, max height 300). scenes[0] cannot have one because the hook title uses that band."
  - "Count callouts support a prefix and decimals so hedged narration ('about 20') renders honestly as '~20'."
metrics:
  completed: 2026-12-02
  tasks: 3
  tests: 68 passed (8 files)
---

# Quick 261202-miv: Caption restyle + callouts Summary

Captions now sit as a single line in the upper third. The spoken word is white and the rest of the page is dim grey. There are also two new reusable callouts, a gold count-up number and a dark label pill. Both are driven by an optional per-scene `callout` in the script schema and render as overlay layers that do not depend on the scene background.

## What changed

- **Captions** (`packages/video/src/Captions.tsx`): pages of 1-3 words on one line (`whiteSpace: pre`). Paging still uses `createTikTokStyleCaptions` with the same settings (600 ms combine, 3 words max). The active word gets a small pop (scale 1 to 1.06). The stroke is gone and only a subtle shadow remains. The `accent` prop was dropped.
- **Core**: `CalloutSchema` (zod discriminated union), plus `callout` added to SceneSchema and to the VideoPropsSchema scene items. A `superRefine` rejects a callout on scenes[0]. `buildVideoProps` passes the callout through and adds no key when it is absent. Also added: `formatCount` (`toFixed` plus regex grouping, no Intl), `rectWithinCaptionBand`, `CALLOUT_BOX`, `CALLOUT_TYPE` and `BRAND.captionDim`. The unused `TYPE.captionStroke` was removed.
- **Callouts** (`packages/video/src/callouts/`): `CountUp` eases from 0 to the target over at most 36 frames after an 8-frame delay, with an `Easing.out(cubic)` curve, gold `BRAND.accent`, tabular-nums, a spring-in and an 8-frame fade-out. `LabelPill` is a pill in ink at 72% with an optional gold lucide icon and a spring pop-in. `Callout` picks between the two.
- **Short.tsx** z-order: Backdrop, then IconScene sequences, then Callout sequences (one per scene that has a callout), then HookTitle, then Captions.
- **HookTitle**: moved to top 1240 and centered within the safe zone (width 840).

## Layout bands (1080x1920)

| Band | y range | Content |
|------|---------|---------|
| Upper third | 210..640 | Captions (block ~365..475) |
| Middle | 640..1280 | Icon scene, ICON_BOX centerY 960 (ring 730..1190) |
| Callout band | 1240..1540 | Callouts (scenes 1+) or the hook title (scene 0) |

## Fixture callouts (short45)

- `habit`: `{ kind: "pill", text: "Habit loop", icon: "Repeat" }`
- `outro`: `{ kind: "count", value: 20, prefix: "~", label: "small choices a day" }`. The `~` keeps the narration's hedge ("about 20").

Narration was checked against HEAD and is identical. `words.json` and `narration.mp3` are untouched, and no TTS or fal calls were made.

## Verification

- `pnpm vitest run`: 68/68 passed. `tsc -p tsconfig.base.json` is clean. `check:random` PASS, `check:pins` PASS.
- `pnpm run smoke`: PASS. out/short45.mp4 is 1080x1920 h264/yuv420p with aac audio and runs 49.877 s (rendered in 57.3 s at concurrency 2).
- Stills in `out/stills/restyle/` (all checked visually):
  - `t01_2s.png`: caption "their **chair** in" in the upper third. The hook title is below the ring.
  - `habit_pill.png`: caption "likely **reason**" with the "Habit loop" pill under the ring.
  - `mid_count.png`: gold count mid-ease showing "~15".
  - `outro_count.png`: settled at "~20" with the label "small choices a day".
  - Also extracted: `t00_0s`, `t_p25`, `t_p50`, `t_p75`, `t_last`.

## Notes for Phase 2

Captions and Callout are overlay layers in `Short.tsx`. To use the @remotion/three clay scenes, swap only the `IconScene` sequences. Overlays read their geometry from `CAPTION_BOX` and `CALLOUT_BOX` in `@pe/core/tokens`. A 3D scene should keep its focal content inside the middle band (640..1240).

## Deviations from Plan

- **Commit granularity:** I followed the plan's commit structure (one feat commit plus one docs commit) rather than separate TDD RED and GREEN commits. RED was confirmed locally before implementing: 14 new tests failed and then passed.
- **Observation, not fixed:** the outro count animates when the scene starts, about 10 s before the narrator says "about 20". A word-synced callout start would be a possible follow-up.
- **Observation, not fixed:** on the hook scene a decorative IconScene shape can partly sit behind the top of the hook title. The plan accepts this because shapes are decorative and render underneath.

## Self-Check: PASSED

- All created files exist, feat commit f4d9589 is present, and the stills exist.
