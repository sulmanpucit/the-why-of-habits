import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { VideoProps } from "@pe/core";

/** Thin slice: dark background + current spoken word. Plan 02 replaces with D-01 pages. */
export const Short: React.FC<VideoProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;
  const cap = props.captions.find((c) => c.startMs <= currentMs && currentMs < c.endMs);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0B14", justifyContent: "center", alignItems: "center" }}>
      <Audio src={staticFile(props.audioFile)} />
      <div style={{ color: "#fff", fontWeight: 800, fontSize: 96, textAlign: "center", whiteSpace: "pre" }}>
        {cap ? cap.text.trim() : ""}
      </div>
    </AbsoluteFill>
  );
};
