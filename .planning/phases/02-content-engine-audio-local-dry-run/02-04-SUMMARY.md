---
phase: 02-content-engine-audio-local-dry-run
plan: 04
subsystem: video, core, render
tags: [remotion, three, r3f, clay-3d, palettes, determinism, swangle]
requires: [02-01]
provides:
  - four contrast-safe palettes with per-palette caption scrim (PALETTES, getPalette, effectiveScrim)
  - WCAG contrast maths (relativeLuminance, contrastRatio, blendHex)
  - ACTIVE_CLAY_QUALITY full/lean switch (R-3)
  - renderShort with chromiumOptions gl swangle, 240s timeout, returns compositionProps
  - scenes3d clay kit (ClayStage, CameraRig, rigs, Lights, materials, primitives, PillPerson, poses)
  - sets table-chair and phone-desk plus SET_COMPONENTS registry
  - Short clay branch (ClayStage under CaptionScrim/callouts/hook/captions) with IconScene fallback
  - fixtures/clay-smoke/script.json
affects: [02-07]
key-files:
  created:
    - packages/core/src/palettes.ts
    - packages/core/src/contrast.ts
    - packages/core/src/render3d.ts
    - packages/core/test/palettes.test.ts
    - packages/video/src/scenes3d/ (ClayStage, CameraRig, rigs, Lights, materials, primitives, PillPerson, poses, sets/)
    - packages/video/src/CaptionScrim.tsx
    - packages/video/test/rigs.test.ts
    - fixtures/clay-smoke/script.json
  modified:
    - packages/core/src/index.ts
    - packages/core/src/tokens.ts
    - packages/render/src/index.ts
    - packages/video/src/Short.tsx
    - packages/video/src/Captions.tsx
key-decisions:
  - "Camera base moved to position [0,2.3,6.6] / target [0,1.0,0] (plan said [0,2.2,6] / [0,0.8,0]) so the sets sit in the middle band below the caption scrim; sets scaled 0.72."
  - "ORBIT_DEG is 7 (plan: at most 20) because the 0.9-unit displacement cap binds first at the camera radius."
  - "CALLOUT_TYPE.countSize lowered 168 -> 144 in core tokens (see Deviations)."
requirements-completed: [VAR-01]
duration: long (render-bound; shared machine at load 25-50)
completed: 2026-12-02
---

# Phase 2 Plan 04: Clay 3D slice Summary

Soft clay 3D sets (primitives only, faceless pill people) render in one Remotion ThreeCanvas with seeded frame-driven camera rigs under unchanged caption/callout/hook overlays, four contrast-checked palettes, swangle everywhere, and a framemd5-identical determinism proof at concurrency 2.

## Commits
- aa3bd4c feat(02-04): palettes with caption scrims, contrast maths, clay quality switch, swangle render
- ed2e64c feat(02-04): clay 3D kit (rigs, ClayStage, materials, primitives, pill person)
- c827c5e feat(02-04): table-chair and phone-desk sets, Short wiring, palette scrim, clay-smoke fixture
- b0f890c fix(02-04): cap count callout font at 144px for deterministic GPU text over WebGL

## Verification
- `pnpm vitest run packages/core packages/video`: 8 files, 69 tests pass (palettes: contrast for all 4 palettes, caption >= 4.5, dim >= 3.0, accents >= 3.0; rigs: 8 cases incl. loop closure).
- `pnpm run check:random`: PASS. No useFrame, drei, TextureLoader or useTexture in packages/video/src.
- `pnpm run determinism out/clay-smoke 2`: `{"framemd5Equal":true,"audioMd5Equal":true,"fileHashEqual":true}`. Two full 1496-frame renders took 668 s total (about 334 s each, concurrency 2, swangle, on a machine under heavy load from parallel worktrees).
- `pnpm run smoke` (flat Phase 1 path, now swangle): PASS, 1080x1920 h264/yuv420p aac, 49.877 s, render 148.6 s.
- fixtures/short45 and short75 untouched.

## Stills (for the owner)
Absolute paths, from the determinism render of clay-smoke:
- /Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-aa1474a65a4186ccc/out/stills/clay/ (t00_0s, t01_2s, t_p25, t_p50, t_p75, t_last PNGs)
- same files in /Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-aa1474a65a4186ccc/out/stills/clay-smoke/
- full video: /Applications/MAMP/htdocs/psychology-explained/.claude/worktrees/agent-aa1474a65a4186ccc/out/clay-smoke.mp4
(out/ is gitignored.)

## Deviations from Plan

**1. [Rule 1 - Bug] Non-deterministic count callout over WebGL**
- **Found during:** Task 3 determinism proof (framemd5Equal false from frame ~1120, the outro count-up callout).
- **Issue:** With a WebGL canvas in the frame, DOM text at 168 px rendered with sparse non-deterministic AA pixels between runs (raw PNG frames differed, 59 of 81 in the probe range; same at concurrency 1; single stills were stable). Without the callout: 0 differing frames. Shadow blur, scale/opacity snapping and an isolated layer did not help. Font size 150 and 144 pass; 160 still failed.
- **Fix:** `CALLOUT_TYPE.countSize` 168 -> 144 in packages/core/src/tokens.ts (not in the plan file list; single source of truth for CountUp). Pill callouts, captions (<=104 px) and hook (84 px) are unaffected.
- **Commit:** b0f890c
- **Note for 02-07 / CI:** any new DOM text above about 150 px over a 3D scene will hit this; keep large text below that or draw it differently.

**2. Camera framing and set scale tuned visually** (see key-decisions); rig tests still hold (displacement <= 0.9, orbit <= 20 deg, loop closure).

**3. Task 2 and 3 were committed without separate RED/GREEN commits** for rigs (test file and implementation together), as in 02-01.

## Known Stubs
None. Scene types without a set (10 of 12) intentionally fall back to the flat IconScene until plan 02-07 (D-01/D-03).

## Threat surface
No new surface: no network fetch in 3D (no drei/loaders/textures); props enum-validated by VideoPropsSchema.

## Self-Check: PASSED
Commits aa3bd4c, ed2e64c, c827c5e, b0f890c exist; key files present.
