/**
 * Off-white paper with seeded paint splatter (clusters of dots plus a few swoosh strokes, as in
 * the source sticker), and pop-in splatter bursts that mark transitions.
 */
import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP, pop } from "./motion";
import { POP } from "./palette";
import { STAR } from "./Sticker";

const SPLAT = [POP.blue, POP.orange, POP.lime, POP.pink];

export interface Anchor {
  x: number;
  y: number;
  /** Main blob radius. */
  r: number;
  color?: string;
}

const Cluster: React.FC<{ a: Anchor; seed: string; frame: number; fps: number; delay: number }> = ({
  a,
  seed,
  frame,
  fps,
  delay,
}) => {
  const color = a.color ?? SPLAT[Math.floor(random(`${seed}:c`) * SPLAT.length)]!;
  const n = 3 + Math.floor(random(`${seed}:n`) * 3);
  const drift = Math.sin(frame / 50 + random(`${seed}:p`) * 6.28) * 4;
  const s = pop(frame, delay, fps, { damping: 11, stiffness: 140 });
  const sw = random(`${seed}:sw`) < 0.55;
  const swA = random(`${seed}:swa`) * Math.PI * 2;
  const swR = a.r * (1.9 + random(`${seed}:swr`) * 0.8);
  return (
    <g transform={`translate(${a.x} ${a.y + drift}) scale(${s})`}>
      <circle r={a.r} fill={color} />
      {Array.from({ length: n }, (_, i) => {
        const ang = random(`${seed}:a${i}`) * Math.PI * 2;
        const dist = a.r * (1.15 + random(`${seed}:d${i}`) * 1.1);
        const r = a.r * (0.14 + random(`${seed}:r${i}`) * 0.45);
        return <circle key={i} cx={Math.cos(ang) * dist} cy={Math.sin(ang) * dist} r={r} fill={color} />;
      })}
      {sw ? (
        <path
          d={`M${Math.cos(swA) * swR} ${Math.sin(swA) * swR} q${30 * Math.cos(swA + 1.4)} ${30 * Math.sin(swA + 1.4)} ${
            70 * Math.cos(swA + 1.9)
          } ${70 * Math.sin(swA + 1.9)}`}
          stroke={color}
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
        />
      ) : null}
    </g>
  );
};

/** Paper background with splatter clusters at the given anchors. */
export const Paper: React.FC<{ seed: string; anchors: Anchor[]; children?: React.ReactNode }> = ({
  seed,
  anchors,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: POP.paper }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {/* paper tooth: tiny seeded specks */}
        {Array.from({ length: 140 }, (_, i) => (
          <circle
            key={i}
            cx={random(`${seed}:tx${i}`) * width}
            cy={random(`${seed}:ty${i}`) * height}
            r={1.5 + random(`${seed}:tr${i}`) * 3}
            fill={POP.paperDot}
          />
        ))}
        {anchors.map((a, i) => (
          <Cluster key={i} a={a} seed={`${seed}:${i}`} frame={frame} fps={fps} delay={2 + i * 2} />
        ))}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

/** A splatter burst: dots fly out and pop, a couple of outlined stars spin in, then it all shrinks away. */
export const Burst: React.FC<{
  x: number;
  y: number;
  at: number;
  seed: string;
  colors?: string[];
  radius?: number;
  life?: number;
}> = ({ x, y, at, seed, colors = [POP.lime, POP.pink], radius = 150, life = 26 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at || frame > at + life + 10) return null;
  const out = interpolate(frame, [at + life, at + life + 10], [1, 0], CLAMP);
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: 9 }, (_, i) => {
        const ang = (i / 9) * Math.PI * 2 + random(`${seed}:a${i}`) * 0.6;
        const p = pop(frame, at + (i % 3), fps, { damping: 14, stiffness: 120 });
        const dist = radius * (0.55 + random(`${seed}:d${i}`) * 0.55) * p;
        const r = (7 + random(`${seed}:r${i}`) * 17) * Math.min(1, p * 1.3) * out;
        return (
          <circle
            key={i}
            cx={Math.cos(ang) * dist}
            cy={Math.sin(ang) * dist}
            r={Math.max(0, r)}
            fill={colors[i % colors.length]}
          />
        );
      })}
      {[0, 1].map((k) => {
        const p = pop(frame, at + 2 + k * 3, fps, { damping: 8, stiffness: 160 });
        const ang = random(`${seed}:s${k}`) * Math.PI * 2;
        const dist = radius * 0.8;
        return (
          <g
            key={k}
            transform={`translate(${Math.cos(ang) * dist} ${Math.sin(ang) * dist}) rotate(${(1 - p) * 140}) scale(${
              Math.max(0, p * out) * (1.3 - k * 0.4)
            })`}
          >
            <path d={STAR} fill={POP.white} stroke={POP.ink} strokeWidth={5} strokeLinejoin="round" />
          </g>
        );
      })}
    </g>
  );
};
