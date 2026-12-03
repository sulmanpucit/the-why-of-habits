---
spike: 001
name: motion-beats
type: comparison
validates: "Given the short45 narration, when every sentence gets its own animated vector beat, then the video reads as changing scenes that follow the words"
verdict: VALIDATED
related: []
tags: [remotion, motion-graphics, visual-style]
---

# Spike 001: Motion beats (3 styles)

## What This Validates
One beat per sentence (16 beats in 50 s, ~3 s each), each a purpose-drawn SVG visual (table+chair push-in, "no" bubble, blinking eye, HABIT type, repetition counter, domino chain, social figures, adult→child copying, 3x3 grid of chairs tucking in, heart, closing ring, stuck 90% bar, nagging bell, chair→brain, years timeline, 20-choice grid + AUTOPILOT toggle).
Same beat code rendered with three themes: **bold** (flat colour per beat, circle-wipe cuts), **paper** (ink lines drawing on, paper grain), **neon** (glowing lines on a dark grid).

## How to Run
`node_modules/.bin/tsx .planning/spikes/001-motion-beats/render.ts all [--stills]` → `out/spike-motion/{bold,paper,neon}.mp4`

## Investigation Trail
- Lucide icons draw on via a CSS var on `stroke-dashoffset` (paths < 100 units in the 24-unit box).
- Custom SVG strokes use `pathLength=1` so draw-on is length independent.
- Spike entry resolves modules through `packages/video/node_modules` via `webpackOverride`.
- Production implication: beats become a library of parameterised "beat types" (counter, compare, chain, grid, timeline, toggle, object-action...) that the script LLM picks per sentence.

## Results
Owner picked **neon** on 2026-12-03 ("neon I like"). Render times (50 s, local, concurrency 4): bold 119 s, neon 245 s, paper 690 s (feTurbulence grain is expensive).
