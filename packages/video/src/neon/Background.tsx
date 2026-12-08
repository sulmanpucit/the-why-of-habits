import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FRAME, NEON } from "@pe/core";
import { BEAT_BOX, CONTENT_CX } from "./layout";

const { width: W, height: H } = FRAME;
/** Grid fades from caption-band opacity to full opacity across this y range (above the beat box). */
export const FADE: [number, number] = [BEAT_BOX.top - 140, BEAT_BOX.top + 40];
/** Height of one solid step of the vertical lines' fade (45 steps across the 180px FADE range). */
export const FADE_STEP = 4;

/** One grid stroke: a vertical span (x, y0..y1) or a horizontal line (y, 0..W), with its final alpha. */
export type GridStroke =
  | { kind: "v"; x: number; y0: number; y1: number; alpha: number }
  | { kind: "h"; y: number; alpha: number };

/**
 * Grid geometry for one frame, kept render-deterministic (debug session neon-render-nondeterminism):
 * under swangle with Remotion's shared-memory frame capture, the two render tabs rounded
 * partially-covered and low-alpha grid pixels differently (+-1 level), which made neon renders
 * differ on CI. So:
 * - every 1px line sits on a pixel centre (+0.5) and the drift is whole pixels, so (with
 *   crispEdges) each line covers exactly one pixel column or row, with no anti-aliasing;
 * - the vertical fade uses solid-colour FADE_STEP spans, not an SVG gradient paint;
 * - NEON.grid.opacity is folded into each stroke's alpha instead of a group opacity layer.
 */
export function gridStrokes(frame: number): GridStroke[] {
  const { step, driftPerFrame, opacity, captionBandOpacity } = NEON.grid;
  const drift = Math.round(frame * driftPerFrame) % step;
  const band = captionBandOpacity / opacity;
  const fade = (y: number) => {
    if (y <= FADE[0]) return band;
    if (y >= FADE[1]) return 1;
    return band + ((y - FADE[0]) / (FADE[1] - FADE[0])) * (1 - band);
  };
  const spans: [number, number][] = [[0, FADE[0]]];
  for (let y = FADE[0]; y < FADE[1]; y += FADE_STEP) spans.push([y, Math.min(y + FADE_STEP, FADE[1])]);
  spans.push([FADE[1], H]);

  const strokes: GridStroke[] = [];
  // Columns are phased so one line runs through CONTENT_CX (whole-pixel offset keeps determinism).
  const x0 = CONTENT_CX % step;
  for (let x = x0; x < W; x += step) {
    for (const [y0, y1] of spans) strokes.push({ kind: "v", x: x + 0.5, y0, y1, alpha: fade((y0 + y1) / 2) * opacity });
  }
  for (let i = 0; i < Math.ceil(H / step) + 2; i++) {
    const y = i * step - drift + 0.5;
    strokes.push({ kind: "h", y, alpha: fade(y) * opacity });
  }
  return strokes;
}

/**
 * Spike neon background: navy radial gradient plus a faint grid drifting upwards. In the caption
 * band the grid drops to NEON.grid.captionBandOpacity and a top shade keeps the band at or below
 * NEON.bg.captionBand, so the caption contrast checked in 02-07/02-10 holds on real frames.
 */
export const Background: React.FC = () => {
  const f = useCurrentFrame();
  const { color } = NEON.grid;
  const strokes = gridStrokes(f);
  // One path per vertical fade step (all columns share its alpha), one line per horizontal.
  const vPaths = new Map<number, { d: string; alpha: number }>();
  for (const s of strokes) {
    if (s.kind !== "v") continue;
    const p = vPaths.get(s.y0) ?? { d: "", alpha: s.alpha };
    p.d += `M${s.x} ${s.y0}V${s.y1}`;
    vPaths.set(s.y0, p);
  }
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at ${CONTENT_CX}px 55%, ${NEON.bg.center} 0%, ${NEON.bg.mid} 65%, ${NEON.bg.edge} 100%)`,
      }}
    >
      <svg width={W} height={H} shapeRendering="crispEdges" style={{ position: "absolute" }}>
        {[...vPaths].map(([y0, p]) => (
          <path key={`v${y0}`} d={p.d} stroke={color} strokeOpacity={p.alpha} strokeWidth={1} />
        ))}
        {strokes.map((s) =>
          s.kind === "h" ? (
            <line key={`h${s.y}`} x1={0} y1={s.y} x2={W} y2={s.y} stroke={color} strokeOpacity={s.alpha} strokeWidth={1} />
          ) : null,
        )}
      </svg>
      {/* Caption-band shade: no brighter than NEON.bg.captionBand behind the captions. */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${NEON.bg.edge} 0px, rgba(10,15,36,0.55) 360px, rgba(10,15,36,0.35) ${FADE[0]}px, rgba(10,15,36,0) ${FADE[1]}px)`,
        }}
      />
    </AbsoluteFill>
  );
};
