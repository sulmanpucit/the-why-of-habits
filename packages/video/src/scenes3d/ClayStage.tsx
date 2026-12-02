import React from "react";
import { Sequence, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import {
  ACTIVE_CLAY_QUALITY,
  CLAY_QUALITY,
  type CameraRig as RigName,
  type Layout,
  type Palette,
  type SceneType,
} from "@pe/core";
import { CameraRig } from "./CameraRig";
import { Lights } from "./Lights";
import { Floor } from "./primitives";
import { defaultRig } from "./rigs";

export type SetProps = { palette: Palette; durationInFrames: number; seed: string };

export type StageScene = {
  id: string;
  sceneType?: SceneType;
  rig?: RigName;
  fromFrame: number;
  durFrames: number;
};

type Props = {
  scenes: StageScene[];
  palette: Palette;
  layout: Layout;
  loop: boolean;
  seed: string;
  sets: Partial<Record<SceneType, React.FC<SetProps>>>;
};

/** One WebGL canvas for the whole video; each scene with a built set is a layout-none Sequence. */
export const ClayStage: React.FC<Props> = ({ scenes, palette, layout, loop, seed, sets }) => {
  const { width, height } = useVideoConfig();
  const quality = CLAY_QUALITY[ACTIVE_CLAY_QUALITY];
  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ fov: 38, position: [0, 2.2, 6], near: 0.1, far: 60 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => {
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = quality.shadowType === "vsm" ? THREE.VSMShadowMap : THREE.PCFShadowMap;
        gl.shadowMap.needsUpdate = true;
      }}
    >
      <color attach="background" args={[palette.bg]} />
      <Lights palette={palette} />
      <Floor color={palette.floor} />
      {scenes.map((scene, index) => {
        const SetComponent = scene.sceneType ? sets[scene.sceneType] : undefined;
        if (!SetComponent) return null;
        const rig = loop && index === scenes.length - 1 && scenes[0]?.rig ? scenes[0].rig : (scene.rig ?? defaultRig(seed, index));
        const dur = Math.max(1, scene.durFrames);
        return (
          <Sequence key={scene.id} from={scene.fromFrame} durationInFrames={dur} layout="none">
            <CameraRig rig={rig} layout={layout} loop={loop} durationInFrames={dur} />
            <SetComponent palette={palette} durationInFrames={dur} seed={seed} />
          </Sequence>
        );
      })}
    </ThreeCanvas>
  );
};
