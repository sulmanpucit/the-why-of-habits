import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import type { VideoProps } from "@pe/core";
import { Captions } from "./Captions";
import { Callout } from "./callouts/Callout";
import { NeonShort } from "./neon/NeonShort";
import { Backdrop } from "./scenes/Backdrop";
import { HookTitle } from "./scenes/HookTitle";
import { IconScene } from "./scenes/IconScene";
import "./fonts";

/**
 * Router (D-01 revised 2026-12-03): props with neon beats render NeonShort; scripts without
 * beats (Phase 1 fixtures, smoke) keep the flat IconScene path. No hooks here, so the choice is
 * a pure function of props.
 */
export const Short: React.FC<VideoProps> = (props) =>
  props.beats?.length ? <NeonShort {...props} /> : <FlatShort {...props} />;

/** Phase 1 flat path: icon scenes, callouts, hook title and captions. */
export const FlatShort: React.FC<VideoProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const toFrame = (ms: number) => Math.round((ms / 1000) * fps);
  const starts = props.scenes.map((s, i) => (i === 0 ? 0 : toFrame(s.startMs)));
  const ends = props.scenes.map((_, i) => (i + 1 < props.scenes.length ? starts[i + 1]! : durationInFrames));

  return (
    <AbsoluteFill>
      <Audio src={staticFile(props.audioFile)} />
      <Backdrop accent={props.accent} durationInFrames={durationInFrames} />
      {props.scenes.map((scene, i) => (
        <Sequence key={scene.id} from={starts[i]} durationInFrames={Math.max(1, ends[i]! - starts[i]!)} layout="none">
          <IconScene
            sceneId={scene.id}
            icon={scene.icon}
            seed={props.seed}
            accent={props.accent}
            durationInFrames={Math.max(1, ends[i]! - starts[i]!)}
          />
        </Sequence>
      ))}
      {/* Overlay layers (z-order above any scene background): callouts, hook title, captions. */}
      {props.scenes.map((scene, i) =>
        scene.callout ? (
          <Sequence
            key={`${scene.id}-callout`}
            from={starts[i]}
            durationInFrames={Math.max(1, ends[i]! - starts[i]!)}
            layout="none"
          >
            <Callout callout={scene.callout} durationInFrames={Math.max(1, ends[i]! - starts[i]!)} />
          </Sequence>
        ) : null,
      )}
      <HookTitle title={props.title} fadeEndFrame={ends[0]!} />
      <Captions captionPages={props.captionPages} />
    </AbsoluteFill>
  );
};
