/**
 * Data beats: numbers, sequences, grids, bars, timelines and switches.
 * Every visible element comes from spec.params; timing scales with durationInFrames.
 */
import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { NEON } from "@pe/core";
import { NEON_FONT } from "../fonts";
import {
  CLAMP,
  fitSubject,
  lerp,
  Pill,
  Pop,
  Rays,
  S,
  Subject,
  tint,
  Txt,
  useAt,
  usePop,
  useRamp,
  type BeatProps,
} from "../neon/prims";

// ---------------------------------------------------------------- counter

export const Counter: React.FC<BeatProps<"counter">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { to, unit, badge } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const c0 = at(0.08, 4);
  const c1 = Math.max(c0 + 10, at(0.62, 36));
  const n = Math.round(interpolate(f, [c0, c1], [1, to], { ...CLAMP, easing: Easing.in(Easing.quad) }));
  const p = (n - 1) / Math.max(1, to - 1);
  const cy = badge ? 440 : 480;
  const digits = String(to).length;
  const size = digits >= 4 ? 138 : 158;
  const ticks = 40;
  const done = usePop(c1);
  return (
    <>
      {/* progress ticks around the ring light up with the count */}
      {Array.from({ length: ticks }).map((_, k) => {
        const a = -Math.PI / 2 + (k / ticks) * Math.PI * 2;
        const lit = k / ticks < p;
        return (
          <line
            key={k}
            x1={500 + Math.cos(a) * 345}
            y1={cy + Math.sin(a) * 345}
            x2={500 + Math.cos(a) * 375}
            y2={cy + Math.sin(a) * 375}
            stroke={lit ? accent2 : NEON.ink}
            strokeOpacity={lit ? 1 : 0.25}
            strokeWidth={NEON.sw * 0.9}
            strokeLinecap="round"
            opacity={interpolate(f, [k * 0.4, k * 0.4 + 6], [0, 1], CLAMP)}
          />
        );
      })}
      <g transform={`rotate(${f * 4} 500 ${cy})`}>
        <S d={`M500 ${cy} m0 -300 a300 300 0 1 1 -260 150`} delay={0} sw={NEON.sw * 1.6} stroke={accent} len={18} />
        <S d={`M240 ${cy + 150} l-20 -95 M240 ${cy + 150} l90 -40`} delay={14} sw={NEON.sw * 1.6} stroke={accent} />
      </g>
      <g transform={`translate(500 ${cy}) scale(${1 + 0.08 * Math.max(0, 1 - Math.abs(done - 1) * 4) * (f >= c1 ? 1 : 0)}) translate(-500 ${-cy})`}>
        <Txt x={500} y={cy + 50} size={size} delay={c0}>
          {String(n)}
        </Txt>
      </g>
      <Txt x={500} y={cy + 140} size={58} delay={c0 + 4} weight={500}>
        {unit}
      </Txt>
      {badge ? <Pill x={500} y={890} text={badge.toUpperCase()} size={52} color={accent} solid={false} delay={at(0.5, 30)} /> : null}
    </>
  );
};

// ---------------------------------------------------------------- chain-reaction

export const ChainReaction: React.FC<BeatProps<"chain-reaction">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { count, startLabel, endLabel } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const floor = 720;
  const h = 250;
  const w = 50;
  const left = 130;
  const sp = Math.min(140, (930 - h - left - w) / (count - 1));
  const t0 = at(0.3, 20);
  const step = Math.max(3, Math.min(7, Math.floor(at(0.3) / count)));
  const fallLen = 7;
  const xs = Array.from({ length: count }, (_, k) => left + w / 2 + k * sp);
  const lean = (Math.asin(Math.min(1, (sp - w) / h)) * 180) / Math.PI;
  const lastHit = t0 + (count - 1) * step + fallLen + 2;
  const burst = interpolate(f, [lastHit, lastHit + 4, lastHit + 18], [0, 1, 0], CLAMP);
  return (
    <>
      <S d={`M70 ${floor} H930`} delay={0} sw={NEON.sw * 0.8} />
      {/* the push */}
      <S d={`M50 ${floor - h - 70} Q100 ${floor - h - 110} ${xs[0]! - 20} ${floor - h + 10}`} delay={t0 - 12} stroke={accent2} sw={NEON.sw * 1.2} />
      <S
        d={`M${xs[0]! - 20} ${floor - h + 10} l-8 -46 M${xs[0]! - 20} ${floor - h + 10} l-44 -16`}
        delay={t0 - 6}
        stroke={accent2}
        sw={NEON.sw * 1.2}
        len={6}
      />
      {xs.map((x, k) => {
        const isLast = k === count - 1;
        const a = t0 + k * step;
        const rot = interpolate(f, [a, a + fallLen], [0, isLast ? 90 : lean], { ...CLAMP, easing: Easing.in(Easing.quad) });
        const tone = isLast ? accent : NEON.ink;
        return (
          <g key={k} transform={`rotate(${rot} ${x + w / 2} ${floor})`}>
            <S
              d={`M${x - w / 2} ${floor} V${floor - h} H${x + w / 2} V${floor} Z`}
              fill={isLast ? tint(accent, 0.85) : NEON.fill}
              stroke={tone}
              delay={3 + k * 2}
            />
            <circle cx={x} cy={floor - h * 0.72} r={8} fill={tone} opacity={interpolate(f, [8 + k * 2, 14 + k * 2], [0, 1], CLAMP)} />
            <circle cx={x} cy={floor - h * 0.28} r={8} fill={tone} opacity={interpolate(f, [8 + k * 2, 14 + k * 2], [0, 1], CLAMP)} />
          </g>
        );
      })}
      <g opacity={burst}>
        <Rays cx={xs[count - 1]! + w / 2 + h * 0.55} cy={floor - 30} r1={60} r2={110} n={5} delay={lastHit} color={accent} phase={-Math.PI * 0.95} />
      </g>
      <Txt x={left - 10} y={floor + 100} size={58} anchor="start" delay={10}>
        {startLabel}
      </Txt>
      <Txt x={935} y={floor + 100} size={58} anchor="end" delay={lastHit - 4} color={accent}>
        {endLabel}
      </Txt>
    </>
  );
};

// ---------------------------------------------------------------- grid-fill

export const GridFill: React.FC<BeatProps<"grid-fill">> = ({ spec, durationInFrames: D, accent }) => {
  const { subject, count, filled, caption } = spec.params;
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = useAt(D);
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const top = 70;
  const bottom = 760;
  const cell = Math.min(860 / cols, (bottom - top) / rows);
  const gap = cell * 0.1;
  const x0 = 500 - (cols * cell) / 2;
  const y0 = top + (bottom - top - rows * cell) / 2;
  const t0 = at(0.22, 14);
  const step = filled > 0 ? Math.max(2, Math.min(8, (at(0.62, 40) - t0) / filled)) : 0;
  const lit = filled > 0 ? Math.max(0, Math.min(filled, Math.floor((f - t0) / step) + 1)) : 0;
  const size = fitSubject(subject, (cell - gap) * 0.78, (cell - gap) * 0.62);
  return (
    <>
      {Array.from({ length: count }).map((_, k) => {
        const col = k % cols;
        const row = Math.floor(k / cols);
        const x = x0 + col * cell + cell / 2;
        const y = y0 + row * cell + cell / 2;
        const litAt = t0 + k * step;
        const p = k < filled ? interpolate(f, [litAt, litAt + 6], [0, 1], { ...CLAMP, easing: Easing.inOut(Easing.quad) }) : 0;
        const bump = k < filled && f >= litAt ? spring({ frame: f - litAt, fps, config: { damping: 10 } }) : 1;
        const sc = 1 + 0.08 * (1 - bump) * (f >= litAt ? 1 : 0);
        const s = cell - gap;
        return (
          <Pop key={k} delay={Math.round(k * Math.min(2, 24 / count))} cx={x} cy={y}>
            <g transform={`translate(${x} ${y}) scale(${sc}) translate(${-x} ${-y})`}>
              <rect
                x={x - s / 2}
                y={y - s / 2}
                width={s}
                height={s}
                rx={s * 0.14}
                fill={p > 0.5 ? tint(accent, 0.2) : NEON.card}
                stroke={p > 0.5 ? accent : tint(NEON.ink, 0.25)}
                strokeWidth={NEON.sw * 0.6}
              />
              <Subject
                subject={subject}
                x={x}
                y={y}
                size={size}
                delay={Math.round(k * Math.min(2, 24 / count)) + 2}
                color={p > 0.5 ? accent : undefined}
                tuck={p}
              />
            </g>
          </Pop>
        );
      })}
      {caption ? (
        <Txt x={500} y={880} size={70} delay={at(0.3, 16)}>
          {caption}
        </Txt>
      ) : (
        <Txt x={500} y={890} size={110} delay={t0}>
          {`${lit}/${count}`}
        </Txt>
      )}
    </>
  );
};

// ---------------------------------------------------------------- progress-bar

export const ProgressBar: React.FC<BeatProps<"progress-bar">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { percent, stall, subject } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const b0 = at(0.1, 8);
  const b1 = Math.max(b0 + 10, at(0.5, 30));
  const fill = interpolate(f, [b0, b1], [0, percent / 100], { ...CLAMP, easing: Easing.out(Easing.cubic) });
  const stuck = stall && f > b1;
  const jitter = stuck ? Math.sin(f * 1.3) * 0.008 : 0;
  const barY = subject ? 610 : 480;
  const L = 130;
  const W = 740;
  const H = 86;
  const shown = Math.max(0, Math.min(1, fill + jitter));
  const blink = stuck ? 0.35 + 0.65 * Math.abs(Math.sin((f - b1) / 5)) : 0;
  const subjSize = subject ? fitSubject(subject, 600, 300) : 0;
  return (
    <>
      {subject ? (
        <Subject subject={subject} x={500} y={300} size={subjSize} delay={0} tuck={fill} color={stuck ? accent : undefined} />
      ) : null}
      <S
        d={`M${L + H / 2} ${barY - H / 2} H${L + W - H / 2} A${H / 2} ${H / 2} 0 0 1 ${L + W - H / 2} ${barY + H / 2} H${L + H / 2} A${H / 2} ${H / 2} 0 0 1 ${L + H / 2} ${barY - H / 2} Z`}
        fill={NEON.card}
        delay={4}
      />
      <rect
        x={L + 14}
        y={barY - H / 2 + 14}
        width={Math.max(0, (W - 28) * shown)}
        height={H - 28}
        rx={(H - 28) / 2}
        fill={accent}
      />
      {stall ? (
        <rect
          x={L + 14 + (W - 28) * (percent / 100) + 6}
          y={barY - H / 2 + 14}
          width={Math.max(0, (W - 28) * (1 - percent / 100) - 6)}
          height={H - 28}
          rx={(H - 28) / 2}
          fill="none"
          stroke={accent2}
          strokeWidth={4}
          strokeDasharray="10 10"
          opacity={blink}
        />
      ) : null}
      {[0.25, 0.5, 0.75].map((q, k) => (
        <S key={q} d={`M${L + W * q} ${barY + H / 2 + 22} v26`} delay={8 + k * 2} sw={NEON.sw * 0.7} len={6} />
      ))}
      <Txt x={500} y={barY + (subject ? 220 : 260)} size={subject ? 130 : 150} delay={b0}>
        {`${Math.round(fill * 100)}%`}
      </Txt>
    </>
  );
};

// ---------------------------------------------------------------- timeline

export const Timeline: React.FC<BeatProps<"timeline">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { ticks, marker } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const axisY = 610;
  const xs = ticks.map((_, i) => 150 + (i * 700) / (ticks.length - 1));
  const g = useRamp(at(0.2, 14), at(0.8, 50), Easing.inOut(Easing.quad));
  const x = lerp(xs[0]!, xs[xs.length - 1]!, g);
  const r = lerp(18, 74, g);
  const m0 = at(0.15, 10);
  return (
    <>
      <S d={`M100 ${axisY} H900`} delay={0} />
      <S d={`M900 ${axisY} l-34 -26 M900 ${axisY} l-34 26`} delay={10} len={6} />
      <path d={`M${xs[0]} ${axisY} H${x}`} stroke={accent} strokeWidth={NEON.sw * 1.6} strokeLinecap="round" opacity={f >= m0 ? 1 : 0} />
      {ticks.map((label, i) => {
        const tx = xs[i]!;
        const passed = x >= tx - 1 && f >= m0;
        const d = 4 + i * 5;
        return (
          <React.Fragment key={`${label}-${i}`}>
            <S d={`M${tx} ${axisY - 40} V${axisY + 40}`} delay={d} stroke={passed ? accent2 : NEON.ink} />
            <Txt x={tx} y={axisY + 130} size={62} delay={d} color={passed ? accent2 : NEON.label}>
              {label}
            </Txt>
          </React.Fragment>
        );
      })}
      <Pop delay={m0} cx={x} cy={axisY - r - 12}>
        <circle cx={x} cy={axisY - r - 12} r={r} fill={accent} />
        <circle cx={x - r * 0.3} cy={axisY - r * 1.3 - 12} r={r * 0.22} fill="#fff" opacity={0.75} />
      </Pop>
      <Txt x={x} y={axisY - 2 * r - 50} size={58} delay={m0 + 4}>
        {marker}
      </Txt>
    </>
  );
};

// ---------------------------------------------------------------- toggle-switch

export const ToggleSwitch: React.FC<BeatProps<"toggle-switch">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { label, to } = spec.params;
  const at = useAt(D);
  const flipAt = at(0.35, 20);
  const p = useRamp(flipAt, flipAt + 9, Easing.inOut(Easing.cubic));
  const on = to === "on" ? p : 1 - p;
  const cx = 500;
  const cy = 450;
  const W = 600;
  const H = 260;
  const kx = lerp(cx - W / 2 + H / 2, cx + W / 2 - H / 2, on);
  const trackFill = on > 0.5 ? tint(accent, 0.9) : NEON.card;
  const stroke = on > 0.5 ? accent : NEON.ink;
  return (
    <>
      <Pop delay={0} cx={cx} cy={cy}>
        <rect x={cx - W / 2} y={cy - H / 2} width={W} height={H} rx={H / 2} fill={trackFill} stroke={stroke} strokeWidth={NEON.sw * 1.1} />
        <text
          x={on > 0.5 ? cx - W / 2 + 120 : cx + W / 2 - 120}
          y={cy + 22}
          fontSize={64}
          textAnchor="middle"
          fontFamily={NEON_FONT}
          fontWeight={700}
          fill={on > 0.5 ? "#0A0F24" : NEON.captionDim}
        >
          {on > 0.5 ? "ON" : "OFF"}
        </text>
        <circle cx={kx} cy={cy} r={H / 2 - 22} fill={on > 0.5 ? "#FFFFFF" : tint(NEON.ink, 0.35)} stroke={on > 0.5 ? "#FFFFFF" : NEON.ink} strokeWidth={NEON.sw * 0.6} />
      </Pop>
      {/* burst fans outward from the knob's end of the track only */}
      <Rays
        cx={to === "on" ? cx + W / 2 - H / 2 : cx - W / 2 + H / 2}
        cy={cy}
        r1={H / 2 + 30}
        r2={H / 2 + 80}
        n={5}
        delay={flipAt + 8}
        color={accent2}
        phase={to === "on" ? -Math.PI / 2 : Math.PI / 2}
        span={Math.PI}
      />
      <Txt x={500} y={800} size={92} delay={6} spacing={6}>
        {label.toUpperCase()}
      </Txt>
    </>
  );
};
