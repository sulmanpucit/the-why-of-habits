/**
 * Environment 1: desk at night. Near props are 3D (in focus); the far city/window lives in a blurred
 * CSS layer behind the canvas (DeskBackdrop), which gives the reference reel's shallow depth of field
 * without a post-processing pass.
 */
import React from "react";
import { AbsoluteFill, random } from "remotion";
import { mat } from "./geo";

export const DESK_Y = 0;

export const DeskSet: React.FC<{ t: number }> = ({ t }) => {
  const glow = 0.95 + 0.05 * Math.sin(t * 1.7);
  return (
    <group>
      {/* desk top and front */}
      <mesh position={[0, -0.04, 0.2]} material={mat("#6B4A36")}>
        <boxGeometry args={[4.2, 0.08, 1.9]} />
      </mesh>
      <mesh position={[0, -0.6, 1.14]} material={mat("#4A3226")}>
        <boxGeometry args={[4.2, 1.1, 0.06]} />
      </mesh>
      {/* monitor, right */}
      <group position={[1.15, 0, -0.45]} rotation={[0, -0.5, 0]}>
        <mesh position={[0, 0.5, 0]} material={mat("#1E2230")}>
          <boxGeometry args={[0.9, 0.56, 0.04]} />
        </mesh>
        <mesh position={[0, 0.5, 0.022]} material={mat("#2E5C9E", { emissive: "#3B78D8", ei: 0.9 * glow })}>
          <planeGeometry args={[0.84, 0.5]} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[-0.2 + (i % 2) * 0.08, 0.66 - i * 0.07, 0.024]} material={mat("#CFE3FF", { emissive: "#CFE3FF", ei: 0.8 })}>
            <planeGeometry args={[0.3 - (i % 3) * 0.06, 0.025]} />
          </mesh>
        ))}
        <mesh position={[0, 0.12, 0]} material={mat("#1E2230")}>
          <boxGeometry args={[0.06, 0.24, 0.06]} />
        </mesh>
        <mesh position={[0, 0.01, 0]} material={mat("#1E2230")}>
          <boxGeometry args={[0.3, 0.02, 0.2]} />
        </mesh>
      </group>
      {/* keyboard */}
      <mesh position={[0.55, 0.012, 0.35]} rotation={[0, -0.2, 0]} material={mat("#2A2E3A")}>
        <boxGeometry args={[0.62, 0.025, 0.2]} />
      </mesh>
      {/* lamp, left */}
      <group position={[-1.35, 0, -0.5]}>
        <mesh position={[0, 0.01, 0]} material={mat("#2F4E5A")}>
          <cylinderGeometry args={[0.12, 0.14, 0.03, 8]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={mat("#2F4E5A")}>
          <cylinderGeometry args={[0.015, 0.015, 0.6, 6]} />
        </mesh>
        <mesh position={[0.08, 0.62, 0]} rotation={[0, 0, -0.5]} material={mat("#2F4E5A")}>
          <coneGeometry args={[0.15, 0.2, 8, 1, true]} />
        </mesh>
        <mesh position={[0.11, 0.56, 0]} material={mat("#FFE2A8", { emissive: "#FFD58A", ei: 1.4 })}>
          <sphereGeometry args={[0.05, 8, 6]} />
        </mesh>
      </group>
      {/* mug and sticky notes */}
      <mesh position={[1.5, 0.08, 0.35]} material={mat("#E8DCC8")}>
        <cylinderGeometry args={[0.07, 0.065, 0.16, 9]} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={i} position={[0.15 + i * 0.22, 0.002, 0.72]} rotation={[-Math.PI / 2, 0, 0.1 * (i ? 1 : -1)]} material={mat(i ? "#F2A541" : "#F2D65A")}>
          <planeGeometry args={[0.12, 0.09]} />
        </mesh>
      ))}
      {/* book stack for the owl */}
      <group position={[-0.75, 0, 0.45]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 0.035, 0]} material={mat("#2F4E7A")}>
          <boxGeometry args={[0.5, 0.07, 0.34]} />
        </mesh>
        <mesh position={[0.02, 0.1, 0]} material={mat("#C8604E")}>
          <boxGeometry args={[0.44, 0.06, 0.3]} />
        </mesh>
      </group>
      {/* lights */}
      <ambientLight intensity={0.3} color="#A9A2C8" />
      <hemisphereLight args={["#7F8CD8", "#3A2418", 0.45]} />
      <pointLight position={[-1.2, 0.6, 0]} intensity={4.2 * glow} distance={5} decay={1.6} color="#FFB867" />
      <pointLight position={[1.0, 0.55, -0.2]} intensity={0.9 * glow} distance={4} decay={1.6} color="#5A8CFF" />
      <directionalLight position={[-1.2, 1.8, 3]} intensity={1.7} color="#FFD9B0" />
    </group>
  );
};

/** far wall + window with city bokeh, blurred like a shallow depth of field */
export const DeskBackdrop: React.FC<{ t: number; blur?: number }> = ({ t, blur = 14 }) => (
  <AbsoluteFill style={{ background: "linear-gradient(180deg, #0C1430 0%, #16204A 45%, #2A2540 100%)" }}>
    <AbsoluteFill style={{ filter: `blur(${blur}px)` }}>
      {/* window frame bars */}
      <div style={{ position: "absolute", left: 120, top: 120, width: 840, height: 1100, border: "26px solid #1B1A2A", borderRadius: 10 }} />
      <div style={{ position: "absolute", left: 528, top: 120, width: 24, height: 1100, background: "#1B1A2A" }} />
      {Array.from({ length: 46 }, (_, i) => {
        const r = (k: string) => random(`desk-bokeh-${i}-${k}`);
        const size = 18 + r("s") * 60;
        const hue = r("c");
        const color = hue < 0.5 ? "#FFD27A" : hue < 0.75 ? "#FF8A5C" : hue < 0.9 ? "#7FC6FF" : "#FFFFFF";
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 160 + r("x") * 760 - size / 2,
              top: 160 + r("y") * 1000 - size / 2,
              width: size,
              height: size,
              borderRadius: size,
              background: color,
              opacity: (0.35 + r("o") * 0.5) * (0.85 + 0.15 * Math.sin(t * (0.5 + r("f")) + i)),
            }}
          />
        );
      })}
    </AbsoluteFill>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 700px 600px at 20% 70%, rgba(255,170,90,0.28) 0%, rgba(255,170,90,0) 100%)" }} />
  </AbsoluteFill>
);
