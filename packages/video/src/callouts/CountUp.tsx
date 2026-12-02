import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND, CALLOUT_BOX, CALLOUT_TYPE, formatCount } from "@pe/core";
import { DISPLAY_FONT } from "../fonts";
import { CAPTION_SHADOW } from "../Captions";

type Props = {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label?: string;
  durationInFrames: number;
};

/** Gold number easing 0 -> value (frame is Sequence-local). Deterministic: no random/Date. */
export const CountUp: React.FC<Props> = ({ value, decimals, prefix, suffix, label, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay = 8;
  const countFrames = Math.max(1, Math.min(36, durationInFrames - 20));
  const n = interpolate(frame, [delay, delay + countFrames], [0, value], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const enter = spring({ frame: frame - delay + 4, fps, config: { damping: 13 } });
  const scale = interpolate(enter, [0, 1], [0.7, 1]);
  const fadeOut = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: Math.min(enter, fadeOut),
        transform: `scale(${scale})`,
      }}
    >
      <div
        style={{
          color: BRAND.accent,
          fontFamily: DISPLAY_FONT,
          fontSize: CALLOUT_TYPE.countSize,
          fontWeight: CALLOUT_TYPE.countWeight,
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1,
          textShadow: CAPTION_SHADOW,
        }}
      >
        {formatCount(n, { decimals, prefix, suffix })}
      </div>
      {label ? (
        <div
          style={{
            marginTop: 12,
            maxWidth: CALLOUT_BOX.maxWidth,
            textAlign: "center",
            color: BRAND.text,
            fontFamily: DISPLAY_FONT,
            fontSize: CALLOUT_TYPE.labelSize,
            fontWeight: CALLOUT_TYPE.labelWeight,
            lineHeight: 1.15,
            textShadow: CAPTION_SHADOW,
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};
