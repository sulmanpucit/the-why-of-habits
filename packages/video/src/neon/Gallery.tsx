import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { CAPTION_BOX, NEON } from "@pe/core";
import { BEAT_COMPONENTS } from "../beats";
import { BEAT_EXAMPLES } from "../beats/examples";
import { NEON_FONT } from "../fonts";
import { Background } from "./Background";
import { BeatFrame } from "./BeatFrame";
import { neonAccents } from "./NeonShort";
import { LUCIDE_DRAW_CSS, type BeatProps } from "./prims";

/** Frames each gallery slot shows one example beat. */
export const GALLERY_SLOT = 90;
export const GALLERY_FRAMES = GALLERY_SLOT * BEAT_EXAMPLES.length;

/**
 * Owner-facing gallery (no audio): every beat type from BEAT_EXAMPLES, one per 3 s slot, on the
 * real neon background and beat frame, with the type name in the caption band.
 */
export const NeonGallery: React.FC<{ seed: string }> = ({ seed }) => {
  const [accent, accent2] = neonAccents(NEON.accent);
  return (
    <AbsoluteFill style={{ background: NEON.bg.mid }}>
      <style>{LUCIDE_DRAW_CSS}</style>
      <Background />
      {BEAT_EXAMPLES.map((spec, i) => {
        const C = BEAT_COMPONENTS[spec.type] as React.FC<BeatProps> | undefined;
        if (!C) return null;
        return (
          <Sequence key={spec.type} from={i * GALLERY_SLOT} durationInFrames={GALLERY_SLOT} layout="none">
            <BeatFrame index={i} dur={GALLERY_SLOT} seed={seed} layout="center-hero">
              <C spec={spec} seed={seed} index={i} durationInFrames={GALLERY_SLOT} accent={accent} accent2={accent2} />
            </BeatFrame>
            <div
              style={{
                position: "absolute",
                left: CAPTION_BOX.centerX - CAPTION_BOX.maxWidth / 2,
                width: CAPTION_BOX.maxWidth,
                top: CAPTION_BOX.centerY,
                transform: "translateY(-50%)",
                textAlign: "center",
                fontFamily: NEON_FONT,
                fontWeight: 700,
                fontSize: 88,
                color: NEON.captionText,
                textShadow: NEON.captionGlow,
              }}
            >
              {spec.type}
            </div>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
