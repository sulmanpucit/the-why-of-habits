import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND, CALLOUT_TYPE } from "@pe/core";
import { DISPLAY_FONT } from "../fonts";
import { getIcon } from "../icons";

type Props = { text: string; icon?: string; durationInFrames: number };

/** Dark translucent rounded pill with white text (optional gold icon) that springs in. */
export const LabelPill: React.FC<Props> = ({ text, icon, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 6, fps, config: { damping: 12, stiffness: 160 } });
  const scale = interpolate(pop, [0, 1], [0.6, 1]);
  const opacityIn = interpolate(pop, [0, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const Icon = icon ? getIcon(icon) : null;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        padding: "22px 44px",
        borderRadius: 999,
        background: "rgba(14,17,22,0.72)",
        border: "2px solid rgba(255,255,255,0.12)",
        color: BRAND.text,
        fontFamily: DISPLAY_FONT,
        fontSize: CALLOUT_TYPE.pillSize,
        fontWeight: CALLOUT_TYPE.pillWeight,
        lineHeight: 1.1,
        whiteSpace: "nowrap",
        opacity: Math.min(opacityIn, fadeOut),
        transform: `scale(${scale})`,
      }}
    >
      {Icon ? <Icon size={CALLOUT_TYPE.pillIconSize} color={BRAND.accent} strokeWidth={2.2} /> : null}
      <span>{text}</span>
    </div>
  );
};
