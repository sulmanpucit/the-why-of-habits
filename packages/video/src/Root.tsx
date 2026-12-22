import React from "react";
import { Composition } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { BRAND, CAPTION_BOX, TYPE, VideoPropsSchema, type CaptionMeasure, type VideoProps } from "@pe/core";
import { DISPLAY_FONT, montserrat, NEON_FONT, neonFont } from "./fonts";
import { Short } from "./Short";
import { GALLERY_FRAMES, NeonGallery } from "./neon/Gallery";
import { PrototypeCompositions } from "./proto/Prototypes";

const defaultProps: VideoProps = {
  seed: "default",
  accent: BRAND.accent,
  fps: 30,
  tailMs: 600,
  audioFile: "narration.mp3",
  audioDurationMs: 3000,
  title: "Default",
  scenes: [{ id: "s1", icon: "Brain", startMs: 0, endMs: 3000 }],
  captions: [{ text: "Hello", startMs: 0, endMs: 500, timestampMs: 0, confidence: null }],
  captionPages: [
    { text: "Hello", startMs: 0, durationMs: 500, fontSize: 104, tokens: [{ text: "Hello", fromMs: 0, toMs: 500 }] },
  ],
};

export const Root: React.FC = () => (
  <>
    <ShortComposition />
    {/* Owner-facing beat gallery (plan 02-15): one example per beat type, no audio. */}
    <Composition
      id="NeonGallery"
      component={NeonGallery}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={GALLERY_FRAMES}
      defaultProps={{ seed: "gallery" }}
    />
    {/* Conversation-format sample reels (quick 261222-ugl); owner review only, not rendered by the pipeline. */}
    <PrototypeCompositions />
  </>
);

const ShortComposition: React.FC = () => (
  <Composition
    id="Short"
    component={Short}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={90}
    schema={VideoPropsSchema}
    defaultProps={defaultProps}
    calculateMetadata={async ({ props }) => ({
      durationInFrames: Math.ceil(((props.audioDurationMs + props.tailMs) / 1000) * props.fps),
      props: { ...props, captionMeasure: await measureCaptions(props) },
    })}
  />
);

/** The active-word pop scales a token to 1.06 (Captions.tsx). */
const POP_SCALE = 1.06;
/** RESEARCH A2 fallback: average glyph width 0.62 em plus a 12% safety margin. */
const HEURISTIC_CHAR_W = 0.62;
const HEURISTIC_MARGIN = 1.12;

/**
 * Plan 02-10: measures every caption page with real font metrics in Chrome, using the font the
 * composition actually draws (Space Grotesk 700 on the neon path, Montserrat 900 on the flat one).
 * Runs inside calculateMetadata, so selectComposition hands the result back to renderShort.
 */
async function measureCaptions(props: VideoProps): Promise<CaptionMeasure> {
  const neon = Boolean(props.beats?.length);
  const fontFamily = neon ? NEON_FONT : DISPLAY_FONT;
  const fontWeight = neon ? 700 : TYPE.captionWeight;
  const lines = (t: string) => t.split("\n");
  let widths: number[];
  let method: CaptionMeasure["method"] = "measureText";
  try {
    await (neon ? neonFont : montserrat).waitUntilDone();
    widths = props.captionPages.map((p) =>
      Math.max(
        0,
        ...lines(p.text).map(
          (line) =>
            measureText({
              text: line,
              fontFamily,
              fontSize: p.fontSize,
              fontWeight,
              validateFontIsLoaded: true,
              additionalStyles: { whiteSpace: "pre" },
            }).width,
        ),
      ) * POP_SCALE,
    );
  } catch {
    method = "heuristic";
    widths = props.captionPages.map(
      (p) => Math.max(0, ...lines(p.text).map((l) => l.length)) * p.fontSize * HEURISTIC_CHAR_W * HEURISTIC_MARGIN,
    );
  }
  let widestPageIndex = 0;
  widths.forEach((w, i) => {
    if (w > widths[widestPageIndex]!) widestPageIndex = i;
  });
  return {
    method,
    maxWidthPx: Math.round((widths[widestPageIndex] ?? 0) * 10) / 10,
    overflowPages: widths.flatMap((w, i) => (w > CAPTION_BOX.maxWidth ? [i] : [])),
    widestPageIndex,
  };
}
