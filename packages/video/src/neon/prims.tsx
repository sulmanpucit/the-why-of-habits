/**
 * Neon drawing primitives, ported from spike 001 (neon theme only, no theme context).
 * Every animation is a pure function of the Sequence-local frame; geometry is authored in the
 * 1000-unit beat viewBox (see layout.ts).
 */
import React from "react";
import { Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { LucideIcon } from "lucide-react";
import { NEON, type BeatSpec, type BeatType, type VisualSubject } from "@pe/core";
import { NEON_FONT } from "../fonts";
import { BEAT_ICON_COMPONENTS } from "./icons";

/** Props every beat component receives. Beats read nothing else (params-only rendering). */
export type BeatProps<T extends BeatType = BeatType> = {
  spec: Extract<BeatSpec, { type: T }>;
  seed: string;
  index: number;
  /** Local frames the beat is fully on screen (exit fade starts here). */
  durationInFrames: number;
  /** Main neon accent of this beat. */
  accent: string;
  /** The other neon accent (secondary highlights). */
  accent2: string;
};

export const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Seeded 0..1 for a beat; the only randomness source on the neon path. */
export const beatRandom = (seed: string, index: number, key: string) => random(`${seed}:${index}:${key}`);

/** "#RRGGBB" + alpha -> rgba(). */
export const tint = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Local frame at fraction p of the beat, never below `min` (keeps short beats readable). */
export const useAt = (durationInFrames: number) => (p: number, min = 0) => Math.max(min, Math.round(p * durationInFrames));

export const useDraw = (delay = 0, len: number = NEON.drawFrames) => {
  const f = useCurrentFrame();
  return interpolate(f - delay, [0, len], [0, 1], { ...CLAMP, easing: Easing.inOut(Easing.cubic) });
};

export const usePop = (delay = 0) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping: NEON.springDamping } });
};

/** Eased 0..1 between two local frames. */
export const useRamp = (a: number, b: number, ease = Easing.inOut(Easing.cubic)) => {
  const f = useCurrentFrame();
  return interpolate(f, [a, Math.max(a + 1, b)], [0, 1], { ...CLAMP, easing: ease });
};

/** Stroke weight that stays visually even when a primitive is drawn scaled by `s`. */
const swFor = (s: number, k = 1) => (NEON.sw * k * Math.min(1.25, Math.max(0.7, s))) / s;

type SProps = {
  d: string;
  delay?: number;
  fill?: string;
  stroke?: string;
  sw?: number;
  len?: number;
  dash?: string;
};

/** A stroke that draws itself on; its fill fades in as the stroke completes. */
export const S: React.FC<SProps> = ({ d, delay = 0, fill = "none", stroke = NEON.ink, sw = NEON.sw, len, dash }) => {
  const p = useDraw(delay, len);
  return (
    <path
      d={d}
      pathLength={1}
      strokeDasharray={dash ?? 1}
      strokeDashoffset={dash ? 0 : 1 - p}
      opacity={dash ? p : 1}
      fill={fill}
      fillOpacity={fill === "none" ? 0 : Math.min(1, p * 1.3)}
      stroke={stroke}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
};

/** Neon entrance: fades in while scaling from NEON.popFrom to 1 on a spring. */
export const Pop: React.FC<{ delay?: number; cx: number; cy: number; from?: number; children: React.ReactNode }> = ({
  delay = 0,
  cx,
  cy,
  from = NEON.popFrom,
  children,
}) => {
  const p = usePop(delay);
  const s = from + (1 - from) * p;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`} opacity={Math.min(1, Math.max(0, p))}>
      {children}
    </g>
  );
};

export const Txt: React.FC<{
  x: number;
  y: number;
  size: number;
  children: React.ReactNode;
  color?: string;
  delay?: number;
  anchor?: "start" | "middle" | "end";
  weight?: 500 | 700;
  spacing?: number;
}> = ({ x, y, size, children, color = NEON.label, delay = 0, anchor = "middle", weight = 700, spacing }) => (
  <Pop delay={delay} cx={x} cy={y - size * 0.35}>
    <text
      x={x}
      y={y}
      fontSize={size}
      textAnchor={anchor}
      fontFamily={NEON_FONT}
      fontWeight={weight}
      letterSpacing={spacing}
      fill={color}
    >
      {children}
    </text>
  </Pop>
);

/** Lucide stroke width (24-unit box) so big icons stay bold and small ones do not go hairline. */
const lucideSw = (size: number) => Math.max(NEON.lucideSw, (NEON.sw * 24) / size);

/** Lucide icon drawn on via a CSS variable (icon paths are < 100 units long in the 24-unit box). */
export const Icon: React.FC<{
  icon: LucideIcon;
  x: number;
  y: number;
  size: number;
  delay?: number;
  color?: string;
  len?: number;
}> = ({ icon: I, x, y, size, delay = 0, color = NEON.ink, len }) => {
  const p = useDraw(delay, len ?? NEON.drawFrames * 1.6);
  return (
    <g className="ld" style={{ ["--o" as string]: String(100 * (1 - p)) }}>
      <I x={x - size / 2} y={y - size / 2} width={size} height={size} color={color} strokeWidth={lucideSw(size)} />
    </g>
  );
};

export const LUCIDE_DRAW_CSS =
  ".ld path,.ld circle,.ld rect,.ld line,.ld polyline,.ld polygon,.ld ellipse{stroke-dasharray:100;stroke-dashoffset:var(--o)}";

// ---------- reusable objects (1000-unit scene space) ----------

type ObjProps = { x: number; y: number; s?: number; delay?: number; tone?: string };

/** Side-view table; origin = centre of the top surface. */
export const Table: React.FC<ObjProps> = ({ x, y, s = 1, delay = 0, tone }) => {
  const stroke = tone ?? NEON.ink;
  const fill = tone ? tint(tone, 0.22) : NEON.fill;
  const sw = swFor(s);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <S d="M-220 20 V230" delay={delay + 4} stroke={stroke} sw={sw} />
      <S d="M220 20 V230" delay={delay + 4} stroke={stroke} sw={sw} />
      <S d="M-260 -20 H260 V20 H-260 Z" fill={fill} delay={delay} stroke={stroke} sw={sw} />
      <S d="M-120 -20 V-80 H-60 V-20" fill={fill} delay={delay + 8} stroke={stroke} sw={sw * 0.7} />
    </g>
  );
};

/** Side-view chair facing left; origin = centre of the seat. */
export const Chair: React.FC<ObjProps> = ({ x, y, s = 1, delay = 0, tone }) => {
  const stroke = tone ?? NEON.ink;
  const fill = tone ? tint(tone, 0.3) : NEON.fill;
  const sw = swFor(s);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <S d="M-60 12 V150" delay={delay + 3} stroke={stroke} sw={sw} />
      <S d="M62 12 V150" delay={delay + 3} stroke={stroke} sw={sw} />
      <S d="M48 -210 H80 V0 H48 Z" fill={fill} delay={delay} stroke={stroke} sw={sw} />
      <S d="M-78 -12 H80 V12 H-78 Z" fill={fill} delay={delay} stroke={stroke} sw={sw} />
    </g>
  );
};

/** Table with a chair; `tuck` 1 = chair pushed in, 0 = pulled out. Origin = table top centre. */
export const ChairTable: React.FC<ObjProps & { tuck?: number }> = ({ x, y, s = 1, delay = 0, tone, tuck = 1 }) => (
  <>
    <Table x={x} y={y} s={s} delay={delay} />
    <Chair x={x + lerp(430, 250, tuck) * s} y={y + 80 * s} s={s} delay={delay + 8} tone={tone} />
  </>
);

/** Faceless figure; origin = feet centre. */
export const Figure: React.FC<ObjProps> = ({ x, y, s = 1, delay = 0, tone }) => {
  const stroke = tone ?? NEON.ink;
  const fill = tone ? tint(tone, 0.85) : NEON.fill;
  const sw = swFor(s);
  return (
    <Pop delay={delay} cx={x} cy={y}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <S d="M-80 0 V-90 Q-80 -170 0 -170 Q80 -170 80 -90 V0 Z" fill={fill} delay={delay} stroke={stroke} sw={sw} />
        <S d="M0 -195 m-55 0 a55 55 0 1 0 110 0 a55 55 0 1 0 -110 0" fill={fill} delay={delay + 3} stroke={stroke} sw={sw} />
      </g>
    </Pop>
  );
};

/** A drawn-on question mark (a path, not a glyph, so it stays crisp and deterministic at any size). */
export const Question: React.FC<ObjProps> = ({ x, y, s = 1, delay = 0, tone }) => {
  const stroke = tone ?? NEON.ink;
  const sw = swFor(s, 2.6);
  const dot = usePop(delay + NEON.drawFrames);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <S d="M-70 -110 Q-70 -190 0 -190 Q75 -190 75 -115 Q75 -62 18 -34 Q0 -24 0 8 V40" delay={delay} stroke={stroke} sw={sw} />
      <circle cx={0} cy={110} r={sw * 0.62} fill={stroke} opacity={Math.min(1, dot)} />
    </g>
  );
};

/** Native bounding box of each primitive at s = 1: [width, height, centreX, centreY] from its origin. */
const PRIM_BOX: Record<"chair-table" | "chair" | "table" | "figure" | "question", [number, number, number, number]> = {
  "chair-table": [770, 360, 125, 50],
  chair: [158, 360, 1, -30],
  table: [520, 310, 0, 75],
  figure: [160, 250, 0, -125],
  question: [160, 320, 2, -35],
};

const isPrim = (s: VisualSubject): s is keyof typeof PRIM_BOX => Object.prototype.hasOwnProperty.call(PRIM_BOX, s);

/** Height a subject occupies when drawn at `size` (its longer side = size). */
export const subjectHeight = (subject: VisualSubject, size: number) => {
  if (!isPrim(subject)) return size;
  const [w, h] = PRIM_BOX[subject];
  return (h * size) / Math.max(w, h);
};

/** Largest `size` (longer side) at which the subject fits inside maxW x maxH. */
export const fitSubject = (subject: VisualSubject, maxW: number, maxH: number) => {
  if (!isPrim(subject)) return Math.min(maxW, maxH);
  const [w, h] = PRIM_BOX[subject];
  const k = Math.min(maxW / w, maxH / h);
  return Math.max(w, h) * k;
};

/** Subjects that stand on the floor line (drawn primitives); lucide icons float. */
export const isGrounded = (subject: VisualSubject) => subject === "chair-table" || subject === "chair" || subject === "table" || subject === "figure";

/**
 * Draws any VisualSubject centred at (x, y) with its longer side = size: a custom primitive or a
 * whitelisted lucide icon. `tone` recolours it (accent highlight). `tuck` drives chair-table.
 */
export const Subject: React.FC<{
  subject: VisualSubject;
  x: number;
  y: number;
  size: number;
  delay?: number;
  color?: string;
  tuck?: number;
}> = ({ subject, x, y, size, delay = 0, color, tuck }) => {
  if (!isPrim(subject)) {
    return <Icon icon={BEAT_ICON_COMPONENTS[subject]} x={x} y={y} size={size} delay={delay} color={color ?? NEON.ink} />;
  }
  const [w, h, cx, cy] = PRIM_BOX[subject];
  const s = size / Math.max(w, h);
  const ox = x - cx * s;
  const oy = y - cy * s;
  switch (subject) {
    case "chair-table":
      return <ChairTable x={ox} y={oy} s={s} delay={delay} tone={color} tuck={tuck} />;
    case "chair":
      return <Chair x={ox} y={oy} s={s} delay={delay} tone={color} />;
    case "table":
      return <Table x={ox} y={oy} s={s} delay={delay} tone={color} />;
    case "figure":
      return <Figure x={ox} y={oy} s={s} delay={delay} tone={color} />;
    case "question":
      return <Question x={ox} y={oy} s={s} delay={delay} tone={color} />;
  }
};

/** Straight arrow that draws on from (x1, y1) to (x2, y2). */
export const Arrow: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  delay?: number;
  color?: string;
  sw?: number;
  head?: number;
}> = ({ x1, y1, x2, y2, delay = 0, color = NEON.ink, sw = NEON.sw * 1.4, head = 48 }) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h1 = a + Math.PI * 0.8;
  const h2 = a - Math.PI * 0.8;
  return (
    <>
      <S d={`M${x1} ${y1} L${x2} ${y2}`} delay={delay} stroke={color} sw={sw} len={10} />
      <S
        d={`M${x2 + Math.cos(h1) * head} ${y2 + Math.sin(h1) * head} L${x2} ${y2} L${x2 + Math.cos(h2) * head} ${y2 + Math.sin(h2) * head}`}
        delay={delay + 7}
        stroke={color}
        sw={sw}
        len={8}
      />
    </>
  );
};

/** Rounded pill with centred text. */
export const Pill: React.FC<{
  x: number;
  y: number;
  text: string;
  size: number;
  delay?: number;
  color: string;
  solid?: boolean;
}> = ({ x, y, text, size, delay = 0, color, solid = true }) => {
  const w = Math.max(size * 2.4, text.length * size * 0.66 + size * 1.3);
  const h = size * 1.75;
  return (
    <Pop delay={delay} cx={x} cy={y}>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill={solid ? color : "rgba(10,15,36,0.55)"}
        stroke={color}
        strokeWidth={NEON.sw * 0.8}
      />
      <text
        x={x}
        y={y + size * 0.35}
        fontSize={size}
        textAnchor="middle"
        fontFamily={NEON_FONT}
        fontWeight={700}
        letterSpacing={size * 0.04}
        fill={solid ? "#0A0F24" : NEON.label}
      >
        {text}
      </text>
    </Pop>
  );
};

/** Short radial rays around (cx, cy) between radii r1 and r2. */
export const Rays: React.FC<{
  cx: number;
  cy: number;
  r1: number;
  r2: number;
  n?: number;
  delay?: number;
  color: string;
  phase?: number;
  sw?: number;
  /** Angular span; a partial fan (< 2*PI) puts the first and last ray on its ends. */
  span?: number;
}> = ({ cx, cy, r1, r2, n = 8, delay = 0, color, phase = -Math.PI / 2, sw = NEON.sw * 1.2, span = Math.PI * 2 }) => (
  <>
    {Array.from({ length: n }).map((_, k) => {
      const a = phase + (span >= Math.PI * 2 ? (k / n) * span : (k / Math.max(1, n - 1)) * span);
      return (
        <S
          key={k}
          d={`M${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1} L${cx + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}`}
          delay={delay + k}
          stroke={color}
          sw={sw}
          len={8}
        />
      );
    })}
  </>
);

/** Expanding ring that repeats every `period` frames from `start` (frame-driven, no CSS animation). */
export const Ripple: React.FC<{ cx: number; cy: number; r0: number; r1: number; start: number; period: number; color: string }> = ({
  cx,
  cy,
  r0,
  r1,
  start,
  period,
  color,
}) => {
  const f = useCurrentFrame();
  if (f < start) return null;
  const p = ((f - start) % period) / period;
  return (
    <circle cx={cx} cy={cy} r={lerp(r0, r1, p)} fill="none" stroke={color} strokeWidth={NEON.sw * (1 - p) + 1} opacity={0.8 * (1 - p)} />
  );
};
