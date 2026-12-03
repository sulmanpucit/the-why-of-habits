import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from "remotion";
import { ACTIVE_NEON_QUALITY, NEON, type Layout } from "@pe/core";
import { CLAMP } from "./prims";
import { BEAT_BOX, OVER, VB } from "./layout";

type Props = {
  index: number;
  /** Local frame where the exit fade starts (the beat's on-screen length). */
  dur: number;
  seed: string;
  layout: Layout;
  /** Last beat: holds to the composition end, no exit fade. */
  last?: boolean;
  children: React.ReactNode;
};

/**
 * Positions one beat in BEAT_BOX with a slow Ken Burns push and drift, plus the per-video enter
 * grammar from `layout`. Seeded variation stays inside fixed ranges (kb 1.03..1.07, drift 12..22 px).
 * The only glow on the neon path is the container drop-shadow, off when quality is "lean".
 */
export const BeatFrame: React.FC<Props> = ({ index, dur, seed, layout, last = false, children }) => {
  const f = useCurrentFrame();
  const total = dur + OVER;
  const kb = 1.03 + 0.04 * random(`${seed}:${index}:frame`);
  const sign = random(`${seed}:${index}:frame:dir`) < 0.5 ? -1 : 1;
  const driftPx = sign * (12 + 10 * random(`${seed}:${index}:frame:mag`));

  const scale = interpolate(f, [0, total], [1, kb], CLAMP);
  const drift = interpolate(f, [0, total], [0, driftPx], CLAMP);
  const first = index === 0;
  const ease = { ...CLAMP, easing: Easing.out(Easing.cubic) };
  const enter = first ? 1 : interpolate(f, [0, OVER], [0, 1], CLAMP);
  const exit = last ? 1 : interpolate(f, [dur, dur + OVER], [1, 0], CLAMP);

  let zoom = 1;
  let dx = 0;
  let dy = 0;
  if (!first) {
    if (layout === "center-hero") zoom = interpolate(f, [0, OVER], [0.92, 1], ease);
    else if (layout === "left-third") dx = interpolate(f, [0, OVER], [-50, 0], ease);
    else if (layout === "right-third") dx = interpolate(f, [0, OVER], [50, 0], ease);
    else dy = interpolate(f, [0, OVER], [50, 0], ease);
  }

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: BEAT_BOX.left,
          top: BEAT_BOX.top,
          width: BEAT_BOX.size,
          height: BEAT_BOX.size,
          opacity: Math.min(enter, exit),
          transform: `translate(${dx + drift}px, ${dy}px) scale(${scale * zoom})`,
          filter: ACTIVE_NEON_QUALITY === "full" ? NEON.glow : undefined,
        }}
      >
        <svg viewBox={`0 0 ${VB} ${VB}`} width={BEAT_BOX.size} height={BEAT_BOX.size} style={{ overflow: "visible" }}>
          {children}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
