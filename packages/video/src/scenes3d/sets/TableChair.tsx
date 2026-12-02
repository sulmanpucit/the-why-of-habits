import React from "react";
import { useCurrentFrame } from "remotion";
import { Ball, Capsule, Cyl, RoundBox, Ring } from "../primitives";
import { PillPerson } from "../PillPerson";
import { POSES, blendPose, ramp, type Pose } from "../poses";
import type { SetProps } from "../ClayStage";

const Chair: React.FC<{ x: number; z?: number; rotY?: number; seat: string; legs: string }> = ({
  x,
  z = 0,
  rotY = 0,
  seat,
  legs,
}) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <RoundBox position={[0, 0.45, 0]} size={[0.5, 0.06, 0.5]} radius={0.025} color={seat} />
    <RoundBox position={[-0.22, 0.74, 0]} size={[0.06, 0.52, 0.5]} radius={0.025} color={seat} />
    {([-1, 1] as const).flatMap((a) =>
      ([-1, 1] as const).map((b) => (
        <Cyl key={`${a}${b}`} position={[a * 0.2, 0.21, b * 0.2]} radius={0.03} height={0.42} color={legs} />
      )),
    )}
  </group>
);

/** Cafe table, a chair pushed in by a pill person who stands up from it. Pure function of the local frame. */
export const TableChair: React.FC<SetProps> = ({ palette, durationInFrames }) => {
  const frame = useCurrentFrame();
  const u = Math.min(1, frame / Math.max(1, durationInFrames - 1));
  const { clay } = palette;

  const stand = ramp(u, 0.0, 0.2);
  const walk = ramp(u, 0.2, 0.5);
  const turn = ramp(u, 0.5, 0.58);
  const push = ramp(u, 0.58, 0.88);
  const settle = ramp(u, 0.88, 1);

  const chairX = -0.85 + 0.5 * push;
  const phase = Math.sin(walk * Math.PI * 6) > 0;
  const walking = walk > 0 && walk < 1;

  let pose: Pose = blendPose(POSES.sit, POSES.stand, stand);
  if (walking) pose = blendPose(POSES.stand, phase ? POSES.walk1 : POSES.walk2, 0.9);
  if (u >= 0.5) pose = blendPose(POSES.stand, POSES.push, push);
  if (settle > 0) pose = blendPose(POSES.push, POSES.stand, settle);

  const sitX = -0.85;
  const frontX = -0.5;
  const behindX = chairX - 0.5;
  let x = sitX + (frontX - sitX) * stand;
  let z = 0;
  let rotY = Math.PI / 2;
  if (u >= 0.2) {
    x = frontX + (-1.3 - frontX) * walk;
    z = 0.75 * Math.sin(Math.PI * walk);
    rotY = Math.PI / 2 - Math.PI * ramp(u, 0.2, 0.3) + Math.PI * turn;
  }
  if (u >= 0.5) {
    x = behindX;
    z = 0;
    rotY = Math.PI / 2;
  }

  return (
    <group position={[0.12, 0, 0]} scale={0.72}>
      {/* table */}
      <RoundBox position={[0.35, 0.75, 0]} size={[1.0, 0.06, 0.8]} radius={0.03} color={clay.secondary} />
      {([-1, 1] as const).flatMap((a) =>
        ([-1, 1] as const).map((b) => (
          <Cyl key={`${a}${b}`} position={[0.35 + a * 0.42, 0.36, b * 0.32]} radius={0.04} height={0.72} color={clay.tertiary} />
        )),
      )}
      {/* cup */}
      <Cyl position={[0.5, 0.84, 0.1]} radius={0.07} radiusTop={0.085} height={0.12} color={clay.highlight} />
      <Ring position={[0.585, 0.84, 0.1]} radius={0.04} tube={0.012} color={clay.highlight} />
      <Ball position={[0.15, 0.82, -0.1]} radius={0.06} color={clay.primary} />
      {/* the chair that moves, and the one across the table */}
      <Chair x={chairX} seat={clay.primary} legs={clay.tertiary} />
      <Chair x={1.15} rotY={Math.PI} seat={clay.primary} legs={clay.tertiary} />
      <PillPerson pose={{ ...pose, x, z, rotY }} color={clay.figure} />
    </group>
  );
};
