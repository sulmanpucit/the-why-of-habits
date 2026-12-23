/**
 * One toy-skit frame: blurred backdrop, then a transparent WebGL canvas with the desk set, the owner
 * and the owl. The camera is set during render from `cam`, a pure function of the frame (no r3f loop).
 */
import React from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { DeskBackdrop, DeskSet } from "./DeskSet";
import { ToyOwl, owlToyRest, type OwlToyPose } from "./ToyOwl";
import { ToySal, toyRest, type ToyPose } from "./ToySal";
import type { V3 } from "./geo";

export interface Cam {
  pos: V3;
  look: V3;
  fov: number;
}

/** where the characters sit in the desk set */
export const MARKS = {
  sal: { pos: [0.3, 0.08, -0.38] as V3, rotY: -0.22, scale: 1.12 },
  owl: { pos: [-0.62, 0.13, 0.47] as V3, rotY: 0.45, scale: 1.1 },
};

export const SHOTS: Record<"wide" | "sal" | "owl", Cam> = {
  wide: { pos: [-0.15, 1.2, 4.0], look: [-0.1, 0.62, -0.1], fov: 34 },
  sal: { pos: [-0.75, 1.12, 2.05], look: [0.26, 1.04, -0.38], fov: 30 },
  owl: { pos: [0.1, 0.55, 1.6], look: [-0.62, 0.4, 0.47], fov: 30 },
};

const CameraSet: React.FC<{ cam: Cam }> = ({ cam }) => {
  const camera = useThree((s) => s.camera) as import("three").PerspectiveCamera;
  camera.position.set(...cam.pos);
  camera.fov = cam.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(...cam.look);
  camera.updateMatrixWorld();
  return null;
};

export const ToyStage: React.FC<{ cam: Cam; sal?: ToyPose; owl?: OwlToyPose; blur?: number }> = ({ cam, sal = toyRest, owl = owlToyRest, blur }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill>
      <DeskBackdrop t={t} blur={blur} />
      <ThreeCanvas width={width} height={height} camera={{ fov: cam.fov, position: cam.pos, near: 0.05, far: 40 }} gl={{ antialias: true, alpha: true }}>
        <CameraSet cam={cam} />
        <DeskSet t={t} />
        <group position={MARKS.sal.pos} rotation={[0, MARKS.sal.rotY, 0]} scale={MARKS.sal.scale}>
          <ToySal pose={sal} />
        </group>
        <group position={MARKS.owl.pos} rotation={[0, MARKS.owl.rotY, 0]} scale={MARKS.owl.scale}>
          <ToyOwl pose={owl} />
        </group>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

export const ToyStill: React.FC<{ shot: "wide" | "sal" | "owl"; [k: string]: unknown }> = ({ shot }) => <ToyStage cam={SHOTS[shot]} blur={shot === "wide" ? 8 : 16} />;
