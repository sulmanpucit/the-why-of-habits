import React from "react";
import { spring, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { BRAND, CAPTION_BOX, TYPE, type VideoProps } from "@pe/core";
import { DISPLAY_FONT } from "./fonts";

type Props = Pick<VideoProps, "captionPages"> & {
  textColor?: string;
  dimColor?: string;
  /** Neon path overrides (Space Grotesk 700, cyan glow); defaults keep the Phase 1 look. */
  fontFamily?: string;
  fontWeight?: number;
  textShadow?: string;
};

export const CAPTION_SHADOW = "0 2px 6px rgba(0,0,0,0.55), 0 0 18px rgba(0,0,0,0.35)";

/**
 * Upper-third single-line captions (2026-12-02 restyle): 1-3 word pages, the spoken word
 * bold white with a small pop, other words dim grey. No box/stroke, only a subtle shadow.
 * Overlay layer: independent of the scene background component.
 */
export const Captions: React.FC<Props> = ({
  captionPages,
  textColor = BRAND.text,
  dimColor = BRAND.captionDim,
  fontFamily = DISPLAY_FONT,
  fontWeight = TYPE.captionWeight,
  textShadow = CAPTION_SHADOW,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const page = captionPages.find((p) => p.startMs <= ms && ms < p.startMs + p.durationMs);
  if (!page) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: CAPTION_BOX.centerX - CAPTION_BOX.maxWidth / 2,
        width: CAPTION_BOX.maxWidth,
        top: CAPTION_BOX.centerY,
        transform: "translateY(-50%)",
        textAlign: "center",
        whiteSpace: "pre",
        fontFamily,
        fontWeight,
        fontSize: page.fontSize,
        lineHeight: TYPE.captionLineHeight,
        color: dimColor,
        textShadow,
      }}
    >
      {page.tokens.map((t, i) => {
        const active = t.fromMs <= ms && ms < t.toMs;
        const startFrame = Math.round((t.fromMs / 1000) * fps);
        const pop = spring({ frame: frame - startFrame, fps, config: { damping: 12 } });
        const scale = active ? interpolate(pop, [0, 1], [1, 1.06]) : 1;
        return (
          <span
            key={`${page.startMs}-${i}`}
            style={{
              display: "inline-block",
              color: active ? textColor : dimColor,
              transform: `scale(${scale})`,
            }}
          >
            {t.text}
          </span>
        );
      })}
    </div>
  );
};
