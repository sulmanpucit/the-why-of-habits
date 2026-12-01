import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND, FRAME } from "@pe/core";

/** Ink background with a slow accent glow and a faint dot grid. Frame-driven only. */
export const Backdrop: React.FC<{ accent: string; durationInFrames: number }> = ({ accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  useVideoConfig();
  const drift = interpolate(frame, [0, durationInFrames], [0, 1]);
  const gx = 30 + drift * 40;
  const gy = 30 + Math.sin(drift * Math.PI) * 15;
  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.ink }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${gx}% ${gy}%, ${accent}33 0%, transparent 55%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${BRAND.muted}22 2px, transparent 2px)`,
          backgroundSize: `${FRAME.width / 18}px ${FRAME.width / 18}px`,
          opacity: 0.5,
        }}
      />
    </AbsoluteFill>
  );
};
