# Brand: The Why Of Habits (@TheWhyOfHabits)

> **Current look: "Neon motion beats (2026-12-03)" below.** The Palette, Fonts and Scenes sections that follow describe the Phase 1 flat path, which still renders scripts without beats (fixtures, smoke). The clay palettes are retired.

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

**Primary voice (2026-12-02, quick 261202-lxl):** ElevenLabs **"Brian"**, model **eleven-v3** via fal.ai (`fal-ai/elevenlabs/tts/eleven-v3`, stability 0.5, `apply_text_normalization: auto`, character timestamps → word timings). eleven-v3 has no speed parameter, so `rate` is recorded as `n/a`. Owner picked it after auditioning samples. Configured by `Script.tts` (defaults in `TtsConfigSchema`); key comes only from the `FAL_KEY` env/secret.

**Automatic fallback:** edge-tts `en-GB-RyanNeural` at **+12%** (the top-level `voice`/`rate` script fields) runs when `FAL_KEY` is missing or fal fails after retries. words.json then records `fallbackFrom: "elevenlabs-fal"` and `fallbackReason`. `TTS_PROVIDER=edge` or `tts.provider: "edge"` forces edge.

Cost: about $0.08 per 45 s generation, about $2.5/month at one video/day.

| Brian eleven-v3 (measured 2026-12-02) | short45 | short75 |
|---------------------------------------|---------|---------|
| narration duration                    | 49.2 s (render 49.9 s with tail) | 83.1 s |

Note for Phase 2: the 756-character 45 s fixture ran ~49-50 s on Brian v3, so scripts should target **~680 characters for ~45 s** (SCRIPT-02 target ~45 s, hard cap 60 s). Do not change prompts now.

AI disclosure: `containsSyntheticMedia` stays `true`.

### Fallback voice history (edge-tts)

Voice: `en-GB-RyanNeural` (edge-tts, British male). Owner choice 2026-12-02 from a six-voice comparison (Ava, Andrew, Brian, Emma, Ryan, Christopher). Chosen rate: **+12%**, because Ryan is slower than Ava and +8% put short75 at 76.2 s, over the window.

| Voice / rate | short45 (40-50 s) | short75 (61-75 s) |
|--------------|-------------------|-------------------|
| Ryan +8%     | 47.7 | 76.2 (over) |
| **Ryan +12%** | **46.0** | **73.5** |

Earlier Ava measurements (Plan 07, superseded): +5% 44.5/73.3, +8% 43.3/71.3, +10% 42.5/70.0.

## Icon whitelist

Armchair, Brain, Users, Eye, Clock, Smartphone, Hand, Home, DoorOpen, Lightbulb, Heart, MessageCircle, Repeat, Shield, Sparkles, Footprints, Coffee, Bell, Target, Puzzle. Enforced by `ScriptSchema` (`z.enum(ICON_NAMES)`) and `Record<IconName, LucideIcon>` in `packages/video/src/icons.ts`.

## Neon motion beats (2026-12-03)

The brand look since D-01..D-04 were revised: neon "Midnight Glow" line art, 100% Remotion, one animated vector beat per sentence (spike 001, owner-approved). Tokens live in `packages/core/src/neon.ts` (`NEON`); the renderer is `packages/video/src/neon` plus `packages/video/src/beats`. The clay palettes are retired.

**Palette (fixed, no rotation)**

| Token | Value | Use |
|-------|-------|-----|
| ink | `#7FE7FF` | Line art (cyan) |
| accent | `#FF4FD8` | Main highlight (magenta) |
| accent2 | `#B8FF5C` | Secondary highlight (lime) |
| label | `#E8F7FF` | In-beat text |
| fill / card | cyan at 10% / 6% | Shape and cell fills |
| bg | `#1A2456` center, `#0A0F24` mid, `#05081A` edge | Radial gradient at 50% 55% |
| grid | `#7FE7FF`, 90 px, opacity 0.18 (0.08 in the caption band), drifts 0.6 px/frame | Background |

The video's accent prop picks which of magenta and lime leads; a seeded 25% of beats swap the two.

**Type.** Space Grotesk 500/700 (`@remotion/google-fonts/SpaceGrotesk`), used for captions and in-beat labels. In-beat text stays at or below about 165 viewBox units (about 150 px).

**Captions.** Same upper-third band and paging as before (CAPTION_BOX centerY 420). Space Grotesk 700, active word `#FFFFFF`, inactive words `#5D6894`, glow `0 0 18px rgba(127,231,255,0.45)`. The caption band is shaded so it is never brighter than `#0F1532`.

**Beat box.** `BEAT_BOX = {left: 60, top: 680, size: 900}` (x 60-960, y 680-1580), an SVG with viewBox 0 0 1000 1000. Strokes draw on over 15 frames (7 units wide), elements pop from 0.85 on a damping-18 spring, and the only glow is one `drop-shadow(0 0 10px rgba(127,231,255,0.65))` on the beat container (off when `ACTIVE_NEON_QUALITY` is "lean"). Beats cross-fade over 10 frames, beat 0 is pre-rolled 8 frames, and each beat gets a seeded Ken Burns push (1.03-1.07) and drift (12-22 px). The per-video layout picks the enter grammar: center-hero zooms in, left-third and right-third slide in, high-angle rises. There is no hook title or callout overlay on the neon path.

**The 16 beat types** (params from `BeatSpecSchema` only):

- object-action: a subject slides in or out, drops, shakes, spins or grows, with an optional label (chair-table slide-in is the spike push-in).
- crossed-out: the subject in a speech bubble, then an accent circle and slash, with an optional label.
- eye: blinks, closes with rising Z's, or watches with a moving pupil, with an optional label.
- kinetic-word: a word pops in letter by letter with an accent underline and an optional tag pill.
- counter: a number counts 1 to `to` inside a rotating accent ring, with the unit and an optional badge.
- chain-reaction: `count` dominoes topple in sequence, the last in accent, with start and end labels.
- people-group: `count` figures with one highlighted, and optional dotted links between neighbours.
- copy-pair: a large figure acts with the subject, then a small accent figure repeats it.
- grid-fill: `count` cells holding the subject, the first `filled` light up in sequence, with an optional caption.
- icon-pulse: the subject pulses with ripples and optional rays (Heart is a filled accent heart).
- closing-ring: a ring draws to 80%, pauses, closes, then the subject pops in accent.
- progress-bar: a bar fills to `percent`, jittering when stalled, with an optional subject above.
- notification-badge: the subject swings while an accent badge counts 1 to `count`.
- transform: the `from` subject shrinks aside, an arrow draws, and the `to` subject appears.
- timeline: 2-4 labelled ticks, with the marker travelling and growing along the axis.
- toggle-switch: a big switch flips to on (accent) or off, with its label below.

Owner gallery: `pnpm exec tsx scripts/beat-stills.ts` renders one still per type to `out/stills/neon/`.
