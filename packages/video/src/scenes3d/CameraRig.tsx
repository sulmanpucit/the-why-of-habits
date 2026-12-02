import React from "react";
import { useThree } from "@react-three/fiber";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import type { CameraRig as RigName, Layout } from "@pe/core";
import { rigPose } from "./rigs";

type Props = { rig: RigName; layout: Layout; loop: boolean; durationInFrames: number };

/**
 * Moves the camera from a pure function of the local Sequence frame (no r3f frame loop, no clocks).
 * The camera is mutated during render so it is correct before r3f draws this frame.
 */
export const CameraRig: React.FC<Props> = ({ rig, layout, loop, durationInFrames }) => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera);
  const t = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const { position, target } = rigPose(rig, layout, t, { loop });
  camera.position.set(position[0], position[1], position[2]);
  camera.lookAt(target[0], target[1], target[2]);
  camera.updateMatrixWorld();
  return null;
};
