import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { getPalette, type VideoProps } from "@pe/core";
import { Captions } from "./Captions";
import { CaptionScrim } from "./CaptionScrim";
import { Callout } from "./callouts/Callout";
import { Backdrop } from "./scenes/Backdrop";
import { HookTitle } from "./scenes/HookTitle";
import { IconScene } from "./scenes/IconScene";
import { ClayStage } from "./scenes3d/ClayStage";
import { SET_COMPONENTS, hasClaySet } from "./scenes3d/sets";
import "./fonts";

export const Short: React.FC<VideoProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const toFrame = (ms: number) => Math.round((ms / 1000) * fps);
  const starts = props.scenes.map((s, i) => (i === 0 ? 0 : toFrame(s.startMs)));
  const ends = props.scenes.map((_, i) => (i + 1 < props.scenes.length ? starts[i + 1] : durationInFrames));
  // D-01: clay path only when the script opted in via sceneType; Phase 1 scripts stay flat.
  const clay = props.scenes.some((s) => s.sceneType);
  const palette = getPalette(props.palette ?? "dark-moody");

  const callouts = props.scenes.map((scene, i) =>
    scene.callout ? (
      <Sequence
        key={`${scene.id}-callout`}
        from={starts[i]}
        durationInFrames={Math.max(1, ends[i] - starts[i])}
        layout="none"
      >
        <Callout callout={scene.callout} durationInFrames={Math.max(1, ends[i] - starts[i])} />
      </Sequence>
    ) : null,
  );

  if (!clay) {
    return (
      <AbsoluteFill>
        <Audio src={staticFile(props.audioFile)} />
        <Backdrop accent={props.accent} durationInFrames={durationInFrames} />
        {props.scenes.map((scene, i) => (
          <Sequence key={scene.id} from={starts[i]} durationInFrames={Math.max(1, ends[i] - starts[i])} layout="none">
            <IconScene
              sceneId={scene.id}
              icon={scene.icon}
              seed={props.seed}
              accent={props.accent}
              durationInFrames={Math.max(1, ends[i] - starts[i])}
            />
          </Sequence>
        ))}
        {/* Overlay layers (z-order above any scene background): callouts, hook title, captions. */}
        {callouts}
        <HookTitle title={props.title} fadeEndFrame={ends[0]} />
        <Captions captionPages={props.captionPages} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      <Audio src={staticFile(props.audioFile)} />
      <ClayStage
        scenes={props.scenes.map((s, i) => ({
          id: s.id,
          sceneType: s.sceneType,
          rig: s.rig,
          fromFrame: starts[i],
          durFrames: Math.max(1, ends[i] - starts[i]),
        }))}
        palette={palette}
        layout={props.layout ?? "center-hero"}
        loop={props.loop ?? false}
        seed={props.seed}
        sets={SET_COMPONENTS}
      />
      {/* D-01 code fallback: scenes without a built clay set keep the flat IconScene above the canvas. */}
      {props.scenes.map((scene, i) =>
        hasClaySet(scene.sceneType) ? null : (
          <Sequence
            key={`${scene.id}-flat`}
            from={starts[i]}
            durationInFrames={Math.max(1, ends[i] - starts[i])}
            layout="none"
          >
            <Backdrop accent={props.accent} durationInFrames={Math.max(1, ends[i] - starts[i])} />
            <IconScene
              sceneId={scene.id}
              icon={scene.icon}
              seed={props.seed}
              accent={props.accent}
              durationInFrames={Math.max(1, ends[i] - starts[i])}
            />
          </Sequence>
        ),
      )}
      <CaptionScrim palette={palette} />
      {callouts}
      <HookTitle title={props.title} fadeEndFrame={ends[0]} />
      <Captions captionPages={props.captionPages} textColor={palette.captionText} dimColor={palette.captionDim} />
    </AbsoluteFill>
  );
};
