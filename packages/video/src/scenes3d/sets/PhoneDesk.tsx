import React from "react";
import { useCurrentFrame } from "remotion";
import { Ball, Cyl, RoundBox, Ring } from "../primitives";
import { PillPerson } from "../PillPerson";
import { POSES, blendPose, ramp } from "../poses";
import { useEmissiveMaterial } from "../materials";
import type { SetProps } from "../ClayStage";

/** Desk, lamp and a seated pill person who picks up a glowing phone. Pure function of the local frame. */
export const PhoneDesk: React.FC<SetProps> = ({ palette, durationInFrames }) => {
  const frame = useCurrentFrame();
  const u = Math.min(1, frame / Math.max(1, durationInFrames - 1));
  const { clay } = palette;

  const lift = ramp(u, 0.1, 0.5);
  const pose = blendPose(POSES.sit, POSES.phoneHold, lift);
  const bob = 0.012 * Math.sin(frame * 0.12) * lift;
  const glow = 0.7 + 0.3 * Math.sin(frame * 0.15);
  const screenMat = useEmissiveMaterial(palette.accent, glow);

  const px = 0.1 + (-0.44 - 0.1) * lift;
  const py = 0.77 + (1.2 - 0.77) * lift + bob;
  const pz = 0.1 + (-0.0 - 0.1) * lift;
  const tilt = -Math.PI / 2 * lift;

  return (
    <group position={[0, 0, 0]} scale={0.72}>
      {/* desk */}
      <RoundBox position={[0.35, 0.72, 0]} size={[1.3, 0.07, 0.85]} radius={0.03} color={clay.secondary} />
      {([-1, 1] as const).flatMap((a) =>
        ([-1, 1] as const).map((b) => (
          <Cyl key={`${a}${b}`} position={[0.35 + a * 0.58, 0.35, b * 0.36]} radius={0.04} height={0.7} color={clay.tertiary} />
        )),
      )}
      {/* stool */}
      <Cyl position={[-0.85, 0.45, 0.27]} radius={0.26} height={0.06} color={clay.primary} />
      <Cyl position={[-0.85, 0.22, 0.27]} radius={0.05} height={0.42} color={clay.tertiary} />
      <Cyl position={[-0.85, 0.02, 0.27]} radius={0.24} height={0.04} color={clay.tertiary} />
      {/* cup */}
      <Cyl position={[0.75, 0.82, 0.2]} radius={0.07} radiusTop={0.085} height={0.12} color={clay.highlight} />
      <Ring position={[0.835, 0.82, 0.2]} radius={0.04} tube={0.012} color={clay.highlight} />
      {/* lamp */}
      <Cyl position={[0.95, 0.77, -0.25]} radius={0.12} height={0.04} color={clay.tertiary} />
      <Cyl position={[0.95, 1.05, -0.25]} radius={0.02} height={0.56} color={clay.tertiary} />
      <Cyl position={[0.88, 1.36, -0.25]} radius={0.12} radiusTop={0.03} height={0.14} color={clay.primary} rotation={[0, 0, 0.5]} />
      <Ball position={[0.84, 1.3, -0.25]} radius={0.05} color={palette.accent} material={screenMat} />
      {/* phone: a flat slab that rises from the desk into the hand */}
      <group position={[px, py, pz]} rotation={[0, 0, tilt]}>
        <RoundBox size={[0.16, 0.022, 0.3]} radius={0.01} color={clay.tertiary} />
        <RoundBox position={[0, 0.013, 0]} size={[0.13, 0.006, 0.26]} radius={0.004} color={palette.accent} material={screenMat} />
      </group>
      <PillPerson pose={{ ...pose, x: -0.85, z: 0.27, rotY: Math.PI / 2 }} color={clay.figure} />
    </group>
  );
};
