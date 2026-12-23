/** One SVG skit frame: environment back, characters, environment front. */
import React from "react";
import { AbsoluteFill } from "remotion";
import { ENVS } from "./envs";
import { Owl, owlRest, type OwlPose } from "./Owl";
import { Man, MAN_LOOKS } from "./Man";
import { Sal, SAL_LOOKS } from "./Sal";
import { restPose, WomanArms, type WomanPose } from "./Woman";

export interface SkitSceneProps {
  env: string;
  look: string;
  /** which explainer to draw */
  who?: "man" | "sal";
  t?: number;
  nora?: WomanPose;
  pip?: OwlPose;
  /** camera: zoom and focus point in canvas px */
  cam?: { zoom: number; x: number; y: number };
  [key: string]: unknown;
}

export const SkitScene: React.FC<SkitSceneProps> = ({ env, look, who = "man", t = 0, nora = restPose, pip = owlRest, cam }) => {
  const e = ENVS.find((x) => x.id === env) ?? ENVS[0]!;
  const l = who === "sal" ? (SAL_LOOKS.find((x) => x.id === look) ?? SAL_LOOKS[0]!) : (MAN_LOOKS.find((x) => x.id === look) ?? MAN_LOOKS[0]!);
  const { Back = e.back, Front = e.front } = { Back: e.back, Front: e.front };
  const z = cam?.zoom ?? 1;
  const cx = cam?.x ?? 540;
  const cy = cam?.y ?? 960;
  const vb = `${cx - 540 / z} ${cy - 960 / z} ${1080 / z} ${1920 / z}`;
  return (
    <AbsoluteFill>
      <svg viewBox={vb} width={1080} height={1920} style={{ display: "block" }}>
        <Back t={t} />
        <g transform={`translate(${e.stage.nora.x} ${e.stage.nora.y}) scale(${e.stage.nora.s})`}>
          {who === "sal" ? <Sal look={l as (typeof SAL_LOOKS)[number]} pose={nora} /> : <Man look={l as (typeof MAN_LOOKS)[number]} pose={nora} />}
        </g>
        <Front t={t} />
        <g transform={`translate(${e.stage.nora.x} ${e.stage.nora.y}) scale(${e.stage.nora.s})`}>
          <WomanArms look={l} y={(e.tableY - e.stage.nora.y) / e.stage.nora.s} gesture={nora.gesture} />
        </g>
        <g transform={`translate(${e.stage.pip.x} ${e.stage.pip.y}) scale(${e.stage.pip.s})`}>
          <Owl pose={pip} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export const SkitPreview: React.FC<SkitSceneProps> = (p) => <SkitScene {...p} />;
