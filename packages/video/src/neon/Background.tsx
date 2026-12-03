import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FRAME, NEON } from "@pe/core";
import { BEAT_BOX } from "./layout";

const { width: W, height: H } = FRAME;
/** Grid fades from caption-band opacity to full opacity across this y range (above the beat box). */
const FADE: [number, number] = [BEAT_BOX.top - 140, BEAT_BOX.top + 40];

/**
 * Spike neon background: navy radial gradient plus a faint grid drifting upwards. In the caption
 * band the grid drops to NEON.grid.captionBandOpacity and a top shade keeps the band at or below
 * NEON.bg.captionBand, so the caption contrast checked in 02-07/02-10 holds on real frames.
 */
export const Background: React.FC = () => {
  const f = useCurrentFrame();
  const { step, driftPerFrame, color, opacity, captionBandOpacity } = NEON.grid;
  const drift = (f * driftPerFrame) % step;
  const band = captionBandOpacity / opacity;
  const hOpacity = (y: number) => {
    if (y <= FADE[0]) return band;
    if (y >= FADE[1]) return 1;
    return band + ((y - FADE[0]) / (FADE[1] - FADE[0])) * (1 - band);
  };
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 55%, ${NEON.bg.center} 0%, ${NEON.bg.mid} 65%, ${NEON.bg.edge} 100%)`,
      }}
    >
      <svg width={W} height={H} style={{ position: "absolute", opacity }}>
        <defs>
          <linearGradient id="neon-vgrid" gradientUnits="userSpaceOnUse" x1={0} y1={FADE[0]} x2={0} y2={FADE[1]}>
            <stop offset="0" stopColor={color} stopOpacity={band} />
            <stop offset="1" stopColor={color} stopOpacity={1} />
          </linearGradient>
        </defs>
        {Array.from({ length: Math.ceil(W / step) + 1 }).map((_, i) => (
          <line key={`v${i}`} x1={i * step} y1={0} x2={i * step} y2={H} stroke="url(#neon-vgrid)" strokeWidth={1} />
        ))}
        {Array.from({ length: Math.ceil(H / step) + 2 }).map((_, i) => {
          const y = i * step - drift;
          return <line key={`h${i}`} x1={0} y1={y} x2={W} y2={y} stroke={color} strokeOpacity={hOpacity(y)} strokeWidth={1} />;
        })}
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
