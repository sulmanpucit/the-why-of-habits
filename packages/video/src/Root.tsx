import React from "react";
import { Composition } from "remotion";
import { BRAND, VideoPropsSchema, type VideoProps } from "@pe/core";
import { Short } from "./Short";
import { GALLERY_FRAMES, NeonGallery } from "./neon/Gallery";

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
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.ceil(((props.audioDurationMs + props.tailMs) / 1000) * props.fps),
    })}
  />
);
