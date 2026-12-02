import React from "react";
import { Ball, Capsule } from "./primitives";
import type { Pose } from "./poses";

const UPPER_LEG = 0.42;
const LOWER_LEG = 0.42;
const UPPER_ARM = 0.3;
const LOWER_ARM = 0.28;

type Props = { pose: Pose; color: string; scale?: number };

/** Faceless pill figure (D-02): sphere head, capsule body and limbs, no facial features. */
export const PillPerson: React.FC<Props> = ({ pose, color, scale = 1 }) => {
  const limb = (
    side: 1 | -1,
    arm: [number, number],
    leg: [number, number],
  ) => (
    <>
      {/* leg: hip pivot at hip height */}
      <group position={[side * 0.11, 0, 0]} rotation={[-leg[0], 0, 0]}>
        <Capsule position={[0, -UPPER_LEG / 2, 0]} radius={0.085} length={UPPER_LEG - 0.17} color={color} />
        <group position={[0, -UPPER_LEG, 0]} rotation={[leg[1], 0, 0]}>
          <Capsule position={[0, -LOWER_LEG / 2, 0]} radius={0.075} length={LOWER_LEG - 0.15} color={color} />
        </group>
      </group>
      {/* arm: shoulder pivot above the hip */}
      <group position={[side * 0.27, 0.56, 0]} rotation={[-arm[0], 0, side * 0.06]}>
        <Capsule position={[0, -UPPER_ARM / 2, 0]} radius={0.065} length={UPPER_ARM - 0.13} color={color} />
        <group position={[0, -UPPER_ARM, 0]} rotation={[-arm[1], 0, 0]}>
          <Capsule position={[0, -LOWER_ARM / 2, 0]} radius={0.06} length={LOWER_ARM - 0.12} color={color} />
        </group>
      </group>
    </>
  );
  return (
    <group position={[pose.x, 0, pose.z]} rotation={[0, pose.rotY, 0]} scale={scale}>
      <group position={[0, pose.hipY, 0]}>
        <group rotation={[pose.torsoLean, 0, 0]}>
          <Capsule position={[0, 0.34, 0]} radius={0.2} length={0.34} color={color} />
          <group position={[0, 0.88, 0]} rotation={[0, 0, pose.headTilt]}>
            <Ball radius={0.28} color={color} />
          </group>
        </group>
        {limb(1, pose.armR, pose.legR)}
        {limb(-1, pose.armL, pose.legL)}
      </group>
    </group>
  );
};
