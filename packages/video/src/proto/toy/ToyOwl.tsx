/**
 * Low-poly owl (the asker), matching ToySal: faceted body, big round eyes, pink bow, wings it uses
 * like hands. No beak sync: like the reference creature it talks with bounces and wing lifts.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { blob, mat } from "./geo";

export interface OwlToyPose {
  blink: number;
  /** -1..1 */
  gazeX: number;
  /** body squash-bounce 0..1 */
  bounce: number;
  /** wing lifts 0..1 */
  wingL: number;
  wingR: number;
  /** body tilt (radians) */
  tilt: number;
  turn: number;
  /** 0..1 beak open */
  beak: number;
}

export const owlToyRest: OwlToyPose = { blink: 0, gazeX: 0, bounce: 0, wingL: 0, wingR: 0, tilt: 0, turn: 0, beak: 0 };

const O = {
  body: "#8C93C9",
  dark: "#6F76AE",
  belly: "#E9E3F2",
  disc: "#F4F0F8",
  beak: "#F2A541",
  bow: "#F0628E",
  bowDark: "#D94A76",
  eye: "#1E1A2E",
  iris: "#F0B43C",
};

export const ToyOwl: React.FC<{ pose?: OwlToyPose }> = ({ pose = owlToyRest }) => {
  const body = useMemo(() => blob(2, 41, 0.035), []);
  const belly = useMemo(() => blob(1, 43, 0.03), []);
  const wing = useMemo(() => blob(1, 47, 0.05), []);
  const tuft = useMemo(() => new THREE.ConeGeometry(1, 1, 4), []);
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(1, 14, 10), []);
  const foot = useMemo(() => blob(0, 53, 0.04), []);
  const sq = 1 - pose.bounce * 0.07;
  const st = 1 + pose.bounce * 0.05;
  const lid = Math.min(1, Math.max(0, pose.blink));
  return (
    <group rotation={[0, pose.turn, pose.tilt]}>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={foot} material={mat(O.beak)} position={[s * 0.06, 0.012, 0.08]} scale={[0.04, 0.022, 0.05]} />
      ))}
      <group position={[0, pose.bounce * 0.04, 0]} scale={[st, sq, st]}>
        <mesh geometry={body} material={mat(O.body)} position={[0, 0.2, 0]} scale={[0.19, 0.21, 0.17]} />
        <mesh geometry={belly} material={mat(O.belly)} position={[0, 0.15, 0.07]} scale={[0.13, 0.13, 0.11]} />
        {/* ear tufts */}
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={tuft} material={mat(O.dark)} position={[s * 0.12, 0.4, 0]} rotation={[0, 0, -s * 0.35]} scale={[0.045, 0.1, 0.045]} />
        ))}
        {/* wings */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.17, 0.25, 0]} rotation={[0, 0, s * (0.15 + (s < 0 ? pose.wingL : pose.wingR) * 1.3)]}>
            <mesh geometry={wing} material={mat(O.dark)} position={[s * 0.02, -0.07, 0]} scale={[0.05, 0.11, 0.09]} />
          </group>
        ))}
        {/* face discs and eyes */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.075, 0.27, 0.135]}>
            <mesh geometry={eyeGeo} material={mat(O.disc)} scale={[0.07, 0.07, 0.035]} />
            <mesh geometry={eyeGeo} material={mat(O.iris, { rough: 0.3 })} position={[pose.gazeX * 0.008, 0, 0.022]} scale={[0.045, 0.045 * Math.max(0.08, 1 - lid), 0.02]} />
            <mesh geometry={eyeGeo} material={mat(O.eye, { rough: 0.2 })} position={[pose.gazeX * 0.01, 0, 0.032]} scale={[0.028, 0.028 * Math.max(0.08, 1 - lid), 0.015]} />
            {lid < 0.5 ? <mesh geometry={eyeGeo} material={mat("#ffffff", { emissive: "#ffffff", ei: 0.6 })} position={[0.012 + pose.gazeX * 0.01, 0.012, 0.045]} scale={0.007} /> : null}
          </group>
        ))}
        {/* beak */}
        <mesh geometry={tuft} material={mat(O.beak)} position={[0, 0.215 - pose.beak * 0.004, 0.165]} rotation={[Math.PI * 0.62, 0, 0]} scale={[0.022, 0.05, 0.022]} />
        {/* bow on the right tuft */}
        <group position={[0.11, 0.42, 0.02]} rotation={[0, 0, -0.3]}>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={tuft} material={mat(O.bow)} position={[s * 0.03, 0, 0]} rotation={[0, 0, (s * Math.PI) / 2]} scale={[0.028, 0.05, 0.02]} />
          ))}
          <mesh geometry={foot} material={mat(O.bowDark)} scale={0.016} />
        </group>
      </group>
    </group>
  );
};
