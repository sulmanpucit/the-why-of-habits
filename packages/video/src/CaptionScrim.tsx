import React from "react";
import { AbsoluteFill } from "remotion";
import type { Palette } from "@pe/core";

/** Top gradient behind the caption band: palette scrim colour at maxOpacity fading to transparent. */
export const CaptionScrim: React.FC<{ palette: Palette }> = ({ palette }) => {
  const { color, maxOpacity, heightPx } = palette.scrim;
  const transparent = `${color}00`;
  const solid = `${color}${Math.round(maxOpacity * 255)
    .toString(16)
    .padStart(2, "0")}`;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: heightPx,
          // Held at full opacity across the caption band (210..640) so the token contrast maths holds, then fades out.
          background: `linear-gradient(to bottom, ${solid} 0px, ${solid} 640px, ${transparent} ${heightPx}px)`,
        }}
      />
    </AbsoluteFill>
  );
};
