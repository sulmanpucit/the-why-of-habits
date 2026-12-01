import React from "react";
import { interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Circle, Rect, Triangle } from "@remotion/shapes";
import { evolvePath } from "@remotion/paths";
import { BRAND, ICON_BOX } from "@pe/core";
import { getIcon } from "../icons";

type Props = { sceneId: string; icon: string; seed: string; accent: string; durationInFrames: number };

const RING_R = 230;
const RING_PATH = `M ${RING_R} 0 A ${RING_R} ${RING_R} 0 1 1 ${RING_R} ${RING_R * 2} A ${RING_R} ${RING_R} 0 1 1 ${RING_R} 0`;

/** Animated lucide icon with draw-on accent ring plus seeded shape accents. Rendered inside a <Sequence>. */
export const IconScene: React.FC<Props> = ({ sceneId, icon, seed, accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const Icon = getIcon(icon);

  const scaleIn = spring({ frame, fps, config: { damping: 14 } });
  const float = Math.sin((frame / fps) * Math.PI * 0.8) * 14;
  const fadeOut = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const draw = interpolate(frame, [0, 24], [0, 1], { extrapolateRight: "clamp" });
  const { strokeDasharray, strokeDashoffset } = evolvePath(draw, RING_PATH);

  const r = (n: string) => random(`${seed}-${sceneId}-${n}`);
  const shapes = [0, 1].map((i) => {
    const kind = Math.floor(r(`k${i}`) * 3);
    const size = 70 + r(`s${i}`) * 90;
    const angle = r(`a${i}`) * Math.PI * 2;
    const dist = 250 + r(`d${i}`) * 90;
    const rot = r(`r${i}`) * 360 + frame * (0.6 + r(`v${i}`));
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    const common = { fill: i === 0 ? accent : BRAND.surface, stroke: accent, strokeWidth: 4 };
    const shape =
      kind === 0 ? (
        <Circle radius={size / 2} {...common} />
      ) : kind === 1 ? (
        <Rect width={size} height={size} cornerRadius={14} {...common} />
      ) : (
        <Triangle length={size} direction="up" cornerRadius={8} {...common} />
      );
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          left: ICON_BOX.centerX + x - size / 2,
          top: ICON_BOX.centerY + y * 0.8 - size / 2 + float * (i ? -1 : 1),
          transform: `rotate(${rot}deg)`,
          opacity: 0.85,
        }}
      >
        {shape}
      </div>
    );
  });

  return (
    <div style={{ position: "absolute", inset: 0, opacity: fadeOut }}>
      {shapes}
      <svg
        width={RING_R * 2}
        height={RING_R * 2}
        style={{
          position: "absolute",
          left: ICON_BOX.centerX - RING_R,
          top: ICON_BOX.centerY - RING_R + float,
          overflow: "visible",
        }}
      >
        <path
          d={RING_PATH}
          fill="none"
          stroke={accent}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={strokeDasharray}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          left: ICON_BOX.centerX - ICON_BOX.size / 2,
          top: ICON_BOX.centerY - ICON_BOX.size / 2 + float,
          transform: `scale(${scaleIn})`,
        }}
      >
        <Icon size={ICON_BOX.size} color={BRAND.text} strokeWidth={1.6} />
      </div>
    </div>
  );
};
