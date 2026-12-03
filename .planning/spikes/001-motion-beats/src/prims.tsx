import React, { createContext, useContext } from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { LucideIcon } from "lucide-react";
import { THEMES, type Theme } from "./themes";

export const ThemeCtx = createContext<Theme>(THEMES.bold);
export const useT = () => useContext(ThemeCtx);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const useDraw = (delay = 0, len?: number) => {
  const f = useCurrentFrame();
  const t = useT();
  return interpolate(f - delay, [0, len ?? t.drawFrames], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
};

export const usePop = (delay = 0) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = useT();
  return spring({ frame: f - delay, fps, config: t.spring });
};

/** Eased 0..1 between two local frames. */
export const useRamp = (a: number, b: number, ease = Easing.inOut(Easing.cubic)) => {
  const f = useCurrentFrame();
  return interpolate(f, [a, b], [0, 1], { ...clamp, easing: ease });
};

type SProps = { d: string; delay?: number; fill?: string; stroke?: string; sw?: number; len?: number; dash?: string };
/** A stroke that draws itself on; its fill fades in as the stroke completes. */
export const S: React.FC<SProps> = ({ d, delay = 0, fill = "none", stroke, sw, len, dash }) => {
  const t = useT();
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
      stroke={stroke ?? t.ink}
      strokeWidth={sw ?? t.sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
};

/** Theme-aware entrance: bold overshoots from 0, neon fades from 0.85, paper does not scale. */
export const Pop: React.FC<{ delay?: number; cx: number; cy: number; children: React.ReactNode }> = ({
  delay = 0,
  cx,
  cy,
  children,
}) => {
  const t = useT();
  const p = usePop(delay);
  const s = t.popFrom + (1 - t.popFrom) * p;
  const f = useCurrentFrame();
  const visible = f >= delay ? 1 : 0;
  const opacity = t.id === "neon" ? Math.min(1, p) : visible;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`} opacity={opacity}>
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
  font?: "label" | "caption";
}> = ({ x, y, size, children, color, delay = 0, anchor = "middle", font = "label" }) => {
  const t = useT();
  return (
    <Pop delay={delay} cx={x} cy={y - size * 0.35}>
      <text
        x={x}
        y={y}
        fontSize={size}
        textAnchor={anchor}
        fontFamily={font === "label" ? t.labelFont : t.captionFont}
        fontWeight={font === "label" ? t.labelWeight : t.captionWeight}
        fill={color ?? t.label}
        style={t.id === "bold" ? { paintOrder: "stroke", stroke: t.ink, strokeWidth: size * 0.08 } : undefined}
      >
        {children}
      </text>
    </Pop>
  );
};

/** Lucide icon drawn on via a CSS variable (icon paths are < 100 units long in the 24-unit box). */
export const Icon: React.FC<{ icon: LucideIcon; x: number; y: number; size: number; delay?: number; color?: string; len?: number }> = ({
  icon: I,
  x,
  y,
  size,
  delay = 0,
  color,
  len,
}) => {
  const t = useT();
  const p = useDraw(delay, len ?? t.drawFrames * 1.6);
  return (
    <g className="ld" style={{ ["--o" as string]: String(100 * (1 - p)) }}>
      <I x={x - size / 2} y={y - size / 2} width={size} height={size} color={color ?? t.ink} strokeWidth={t.lucideSw} />
    </g>
  );
};

export const LUCIDE_DRAW_CSS =
  ".ld path,.ld circle,.ld rect,.ld line,.ld polyline,.ld ellipse{stroke-dasharray:100;stroke-dashoffset:var(--o)}";

// ---------- reusable objects (1000-unit scene space) ----------

/** Side-view table; origin = centre of the top surface. */
export const Table: React.FC<{ x: number; y: number; s?: number; delay?: number }> = ({ x, y, s = 1, delay = 0 }) => {
  const t = useT();
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <S d="M-220 20 V230" delay={delay + 4} />
      <S d="M220 20 V230" delay={delay + 4} />
      <S d="M-260 -20 H260 V20 H-260 Z" fill={t.id === "bold" ? t.accent : t.fill} delay={delay} />
      <S d="M-120 -20 V-80 H-60 V-20" fill={t.fill} delay={delay + 8} sw={(t.sw * 0.7) / s} />
    </g>
  );
};

/** Side-view chair facing left; origin = centre of the seat. */
export const Chair: React.FC<{ x: number; y: number; s?: number; delay?: number; color?: string }> = ({
  x,
  y,
  s = 1,
  delay = 0,
  color,
}) => {
  const t = useT();
  const fill = color ?? t.fill;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <S d="M-60 12 V150" delay={delay + 3} />
      <S d="M62 12 V150" delay={delay + 3} />
      <S d="M48 -210 H80 V0 H48 Z" fill={fill} delay={delay} />
      <S d="M-78 -12 H80 V12 H-78 Z" fill={fill} delay={delay} />
    </g>
  );
};

/** Faceless figure; origin = feet centre. */
export const Figure: React.FC<{ x: number; y: number; s?: number; delay?: number; color?: string }> = ({
  x,
  y,
  s = 1,
  delay = 0,
  color,
}) => {
  const t = useT();
  const fill = color ?? t.fill;
  return (
    <Pop delay={delay} cx={x} cy={y}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <S d="M-80 0 V-90 Q-80 -170 0 -170 Q80 -170 80 -90 V0 Z" fill={fill} delay={delay} />
        <S d="M0 -195 m-55 0 a55 55 0 1 0 110 0 a55 55 0 1 0 -110 0" fill={fill} delay={delay + 3} />
      </g>
    </Pop>
  );
};

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
