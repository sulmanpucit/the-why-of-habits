import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { BRAND, CALLOUT_BOX, HOOK_BOX, TYPE } from "@pe/core";
import { DISPLAY_FONT } from "../fonts";

/** Hook title visible from frame 0; fades out by the end of the first scene. */
export const HookTitle: React.FC<{ title: string; fadeEndFrame: number }> = ({ title, fadeEndFrame }) => {
  const frame = useCurrentFrame();
  const fadeStart = Math.max(1, fadeEndFrame - 12);
  const opacity = interpolate(frame, [fadeStart, Math.max(fadeStart + 1, fadeEndFrame)], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (opacity <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: CALLOUT_BOX.centerX - HOOK_BOX.maxWidth / 2,
        top: HOOK_BOX.top,
        width: HOOK_BOX.maxWidth,
        maxWidth: HOOK_BOX.maxWidth,
        opacity,
        textAlign: "center",
        fontFamily: DISPLAY_FONT,
        fontWeight: TYPE.hookWeight,
        fontSize: TYPE.hookSize,
        lineHeight: 1.1,
        color: BRAND.text,
        textShadow: `0 4px 16px ${BRAND.ink}`,
      }}
    >
      {title}
    </div>
  );
};
