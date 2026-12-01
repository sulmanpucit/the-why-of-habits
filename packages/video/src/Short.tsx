import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { BRAND, type VideoProps } from "@pe/core";
import { Captions } from "./Captions";
import "./fonts";

export const Short: React.FC<VideoProps> = (props) => {
  return (
    <AbsoluteFill style={{ backgroundColor: BRAND.ink }}>
      <Audio src={staticFile(props.audioFile)} />
      <Captions captionPages={props.captionPages} accent={props.accent} />
    </AbsoluteFill>
  );
};
