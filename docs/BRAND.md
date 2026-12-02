# Brand: The Why Of Habits (@TheWhyOfHabits)

YouTube Shorts only (D-13/D-16). Source of truth in code: `packages/core/src/tokens.ts`. Components never hold literal colors or pixel values; the accent is a per-video prop (D-03).

## Palette

| Token | Value | Use |
|-------|-------|-----|
| ink | `#0E1116` | Background, caption stroke |
| surface | `#1A1F29` | Shape fills |
| text | `#F7F4EC` | Captions, hook, icons |
| muted | `#A9B0BC` | Dot grid |
| accent (default) | `#FFD23F` | Active caption word, ring, glow (contrast > 10:1 on ink) |

Alternate accents reserved for Phase 2 (unused): `#5EEAD4`, `#FF7A59`, `#A78BFA`.

## Fonts

Montserrat 800/900 (display, captions) and Inter 500/600 (body), loaded with `@remotion/google-fonts` with explicit weights and `latin` subsets.

## Type scale

- Caption: 64-104 px (fit by `fitFontSize`), weight 900, line-height 1.05, no uppercase, 6 px ink stroke (`paint-order: stroke fill`) plus soft shadow.
- Hook title: 84 px, weight 800.
- Body: 44 px.

## SAFE_ZONE

`SAFE_ZONE = {top: 210, bottom: 320, left: 60, right: 120}` on 1080x1920, so usable x 60-960, y 210-1600. `CAPTION_BOX = {centerX: 510, centerY: 1240, maxWidth: 840, maxBottom: 1600}`; captions are centered in the safe box, not the frame.

Source caveat: there is no official organic safe-zone spec from YouTube; these values are a conservative union of the Shorts UI overlays (right action rail, bottom title/channel area, top bar). Re-verify against a screenshot overlay in the human review.

## Caption rules (D-01)

- 1-3 words per page (`createTikTokStyleCaptions` with `combineTokensWithinMilliseconds: 600`, then a hard 3-token cap).
- `white-space: pre`, one line, centered in CAPTION_BOX.
- The active token (by `fromMs`/`toMs`) turns accent and gets a spring pop (scale 1.0 to 1.12, damping 12).
- Display text restores script punctuation/casing over edge-tts words when counts and normalized letters match; otherwise raw edge text is used.

## Scenes (D-02)

Per scene: an animated lucide icon (about 360 px, spring scale-in, float), an accent ring drawn on with `@remotion/paths` `evolvePath`, and two `@remotion/shapes` accents whose kind/size/position/rotation come from `random(seed-sceneId-n)`. Backdrop is a slow accent glow plus a faint dot grid. The hook title is visible from frame 0 and fades by the end of scene 1. No stock footage, AI imagery, or licensed assets.

## Voice and rate (D-04, D-05)

Voice: `en-GB-RyanNeural` (edge-tts, British male). Owner choice 2026-12-02 from a six-voice comparison (Ava, Andrew, Brian, Emma, Ryan, Christopher). Chosen rate: **+12%**, because Ryan is slower than Ava and +8% put short75 at 76.2 s, over the window.

| Voice / rate | short45 (40-50 s) | short75 (61-75 s) |
|--------------|-------------------|-------------------|
| Ryan +8%     | 47.7 | 76.2 (over) |
| **Ryan +12%** | **46.0** | **73.5** |

Earlier Ava measurements (Plan 07, superseded): +5% 44.5/73.3, +8% 43.3/71.3, +10% 42.5/70.0.

## Icon whitelist

Armchair, Brain, Users, Eye, Clock, Smartphone, Hand, Home, DoorOpen, Lightbulb, Heart, MessageCircle, Repeat, Shield, Sparkles, Footprints, Coffee, Bell, Target, Puzzle. Enforced by `ScriptSchema` (`z.enum(ICON_NAMES)`) and `Record<IconName, LucideIcon>` in `packages/video/src/icons.ts`.
