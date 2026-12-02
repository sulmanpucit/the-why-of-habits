import React from "react";
import { CALLOUT_BOX, type Callout as CalloutData } from "@pe/core";
import { CountUp } from "./CountUp";
import { LabelPill } from "./LabelPill";

/**
 * Callout overlay positioned in the callout band (below the icon, above SAFE_ZONE bottom).
 * Independent of IconScene/Backdrop so Phase 2 can swap the scene background freely.
 */
export const Callout: React.FC<{ callout: CalloutData; durationInFrames: number }> = ({ callout, durationInFrames }) => (
  <div
    style={{
      position: "absolute",
      left: CALLOUT_BOX.centerX - CALLOUT_BOX.maxWidth / 2,
      width: CALLOUT_BOX.maxWidth,
      top: CALLOUT_BOX.top,
      maxHeight: CALLOUT_BOX.maxHeight,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    }}
  >
    {callout.kind === "count" ? (
      <CountUp
        value={callout.value}
        decimals={callout.decimals}
        prefix={callout.prefix}
        suffix={callout.suffix}
        label={callout.label}
        durationInFrames={durationInFrames}
      />
    ) : (
      <LabelPill text={callout.text} icon={callout.icon} durationInFrames={durationInFrames} />
    )}
  </div>
);
