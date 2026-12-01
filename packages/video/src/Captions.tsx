import React from "react";
import { spring, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { BRAND, CAPTION_BOX, TYPE, type VideoProps } from "@pe/core";
import { DISPLAY_FONT } from "./fonts";

type Props = Pick<VideoProps, "captionPages" | "accent">;

/** D-01: 1-3 word pages, active word in accent with a small spring pop. */
export const Captions: React.FC<Props> = ({ captionPages, accent }) => {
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
        fontFamily: DISPLAY_FONT,
        fontWeight: TYPE.captionWeight,
        fontSize: page.fontSize,
        lineHeight: TYPE.captionLineHeight,
        color: BRAND.text,
        paintOrder: "stroke fill",
        WebkitTextStroke: `${TYPE.captionStroke}px ${BRAND.ink}`,
        textShadow: `0 6px 18px ${BRAND.ink}`,
      }}
    >
      {page.tokens.map((t, i) => {
        const active = t.fromMs <= ms && ms < t.toMs;
        const startFrame = Math.round((t.fromMs / 1000) * fps);
        const pop = spring({ frame: frame - startFrame, fps, config: { damping: 12 } });
        const scale = active ? interpolate(pop, [0, 1], [1, 1.12]) : 1;
        return (
          <span
            key={`${page.startMs}-${i}`}
            style={{
              display: "inline-block",
              color: active ? accent : BRAND.text,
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
