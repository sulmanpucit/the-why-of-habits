/**
 * Object beats: things that move, get crossed out, get copied or turn into something else.
 * Every visible element comes from spec.params; timing scales with durationInFrames.
 */
import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { NEON, type VisualSubject } from "@pe/core";
import { FLOOR } from "../neon/layout";
import {
  Arrow,
  ChairTable,
  CLAMP,
  Figure,
  fitSubject,
  isGrounded,
  lerp,
  Pop,
  Rays,
  Ripple,
  S,
  Subject,
  subjectHeight,
  tint,
  Txt,
  useAt,
  usePop,
  useRamp,
  type BeatProps,
} from "../neon/prims";

/** Faint floor line under grounded subjects. */
const Floor: React.FC<{ x1?: number; x2?: number; y?: number; delay?: number }> = ({ x1 = 70, x2 = 930, y = FLOOR, delay = 0 }) => (
  <S d={`M${x1} ${y} H${x2}`} delay={delay} sw={NEON.sw * 0.8} />
);

/** Three speed lines trailing a moving object (dir +1: object moves right, lines on its left). */
const SpeedLines: React.FC<{ x: number; y: number; dir: 1 | -1; opacity: number; delay: number; color?: string }> = ({
  x,
  y,
  dir,
  opacity,
  delay,
  color = NEON.ink,
}) => (
  <g opacity={opacity}>
    {[-60, 0, 60].map((dy, k) => {
      const len = k === 1 ? 110 : 75;
      const x0 = x - dir * (k === 1 ? 20 : 0);
      return <S key={k} d={`M${x0} ${y + dy} h${-dir * len}`} delay={delay + k * 2} len={6} stroke={color} />;
    })}
  </g>
);

// ---------------------------------------------------------------- object-action

export const ObjectAction: React.FC<BeatProps<"object-action">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { subject, action, label } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const a0 = at(0.3, 16);
  const a1 = Math.max(a0 + 12, at(0.6, 30));
  const m = useRamp(a0, a1, Easing.inOut(Easing.quad));
  const hasLabel = Boolean(label);
  const floorY = hasLabel ? FLOOR - 20 : FLOOR - 30;

  // The spike push-in: table stays, the chair slides in (or is pulled out).
  if (subject === "chair-table" && (action === "slide-in" || action === "slide-out")) {
    const s = 1.08;
    const ox = 500 - 125 * s;
    const oy = floorY - 230 * s;
    const tuck = action === "slide-in" ? m : 1 - m;
    const chairX = ox + lerp(430, 250, tuck) * s;
    const lines = interpolate(f, [a0, a0 + 6, a1, a1 + 8], [0, 1, 1, 0], CLAMP);
    const dir = action === "slide-in" ? -1 : 1;
    return (
      <>
        <Floor y={floorY} />
        <ChairTable x={ox} y={oy} s={s} delay={4} tuck={tuck} tone={m >= 1 ? accent : undefined} />
        <SpeedLines x={chairX - dir * 120} y={oy + 30 * s} dir={dir as 1 | -1} opacity={lines} delay={a0} />
        {hasLabel ? <Txt x={500} y={915} size={66} delay={at(0.45)}>{label}</Txt> : null}
      </>
    );
  }

  const grounded = isGrounded(subject);
  const size = grounded ? fitSubject(subject, 620, 440) : 420;
  const h = subjectHeight(subject, size);
  const restY = grounded ? floorY - h / 2 : hasLabel ? 470 : 500;
  let x = 500;
  let y = restY;
  let rot = 0;
  let scale = 1;
  let fade = 1;
  const extras: React.ReactNode[] = [];

  switch (action) {
    case "slide-in": {
      x = lerp(grounded ? 760 : 700, 500, m);
      const lines = interpolate(f, [a0, a0 + 6, a1, a1 + 8], [0, 1, 1, 0], CLAMP);
      extras.push(<SpeedLines key="sl" x={x + Math.min(size, 420) / 2 + 30} y={restY} dir={-1} opacity={lines} delay={a0} />);
      break;
    }
    case "slide-out": {
      x = lerp(470, grounded ? 780 : 720, m);
      fade = lerp(1, 0.45, m);
      scale = lerp(1, 0.82, m);
      const lines = interpolate(f, [a0, a0 + 6, a1, a1 + 8], [0, 1, 1, 0], CLAMP);
      extras.push(<SpeedLines key="sl" x={x - (size * scale) / 2 - 30} y={restY} dir={1} opacity={lines} delay={a0} />);
      // Dashed ghost where it used to be.
      extras.push(
        <g key="ghost" opacity={interpolate(f, [a0 + 6, a1], [0, 0.9], CLAMP)}>
          <rect
            x={470 - size * 0.42}
            y={restY - h * 0.55}
            width={size * 0.84}
            height={h * 1.1}
            rx={40}
            fill="none"
            stroke={accent}
            strokeWidth={NEON.sw}
            strokeDasharray="18 22"
          />
        </g>,
      );
      break;
    }
    case "drop": {
      const land = a0 + 12;
      const fall = interpolate(f, [a0, land], [0, 1], { ...CLAMP, easing: Easing.in(Easing.quad) });
      const t = Math.max(0, f - land);
      const bounce = f > land ? Math.abs(Math.sin(t / 3.2)) * 70 * Math.exp(-t / 7) : 0;
      y = lerp(restY - 300, restY, fall) - bounce;
      const squash = f > land ? 1 - 0.12 * Math.exp(-t / 3) : 1;
      scale = squash;
      const impact = interpolate(f, [land, land + 4, land + 16], [0, 1, 0], CLAMP);
      const base = grounded ? floorY : restY + h / 2 + 20;
      extras.push(
        <g key="impact" opacity={impact}>
          <S d={`M${500 - size / 2 - 20} ${base - 10} l-70 -40`} delay={land} len={4} stroke={accent2} />
          <S d={`M${500 - size / 2 - 30} ${base - 2} l-90 0`} delay={land} len={4} stroke={accent2} />
          <S d={`M${500 + size / 2 + 20} ${base - 10} l70 -40`} delay={land} len={4} stroke={accent2} />
          <S d={`M${500 + size / 2 + 30} ${base - 2} l90 0`} delay={land} len={4} stroke={accent2} />
        </g>,
      );
      if (!grounded) {
        const shadowK = lerp(0.4, 1, fall);
        extras.push(
          <ellipse key="shadow" cx={500} cy={restY + h / 2 + 40} rx={(size / 2) * shadowK} ry={18 * shadowK} fill={NEON.fill} />,
        );
      }
      break;
    }
    case "shake": {
      const env = interpolate(f, [a0, a0 + 4, a1, a1 + 10], [0, 1, 1, 0], CLAMP);
      rot = Math.sin(f * 1.25) * 9 * env;
      x = 500 + Math.sin(f * 1.7) * 10 * env;
      const marks = env;
      const r = size / 2 + 50;
      extras.push(
        <g key="marks" opacity={marks}>
          <S d={`M${500 - r} ${restY - 70} q-40 70 0 140`} delay={a0} len={6} stroke={accent} />
          <S d={`M${500 - r - 50} ${restY - 100} q-55 100 0 200`} delay={a0 + 2} len={6} stroke={accent} />
          <S d={`M${500 + r} ${restY - 70} q40 70 0 140`} delay={a0} len={6} stroke={accent} />
          <S d={`M${500 + r + 50} ${restY - 100} q55 100 0 200`} delay={a0 + 2} len={6} stroke={accent} />
        </g>,
      );
      break;
    }
    case "spin": {
      rot = 360 * m;
      const r = Math.max(size, h) / 2 + 70;
      extras.push(
        <g key="orbit">
          <S d={`M${500 + r} ${restY} A${r} ${r} 0 0 1 ${500} ${restY + r}`} delay={a0 - 6} stroke={accent} sw={NEON.sw * 1.3} />
          <Arrow x1={500 + 20} y1={restY + r} x2={500 - 10} y2={restY + r} delay={a0 + 4} color={accent} head={36} />
          <S d={`M${500 - r} ${restY} A${r} ${r} 0 0 1 ${500} ${restY - r}`} delay={a0 - 2} stroke={accent2} sw={NEON.sw * 1.3} />
          <Arrow x1={500 - 20} y1={restY - r} x2={500 + 10} y2={restY - r} delay={a0 + 8} color={accent2} head={36} />
        </g>,
      );
      break;
    }
    case "grow": {
      scale = interpolate(f, [a0, a1], [0.62, 1.12], { ...CLAMP, easing: Easing.out(Easing.back(1.6)) });
      extras.push(<Ripple key="rp" cx={500} cy={restY} r0={size * 0.35} r1={size * 0.8} start={a0} period={22} color={accent} />);
      break;
    }
  }

  const pivotY = grounded && action !== "spin" ? restY + h / 2 : restY;
  const preScale = action === "grow" ? 0.62 : 1;
  const sc = f < a0 ? preScale : scale;
  return (
    <>
      {grounded ? <Floor y={floorY} /> : null}
      {extras}
      <g
        opacity={fade}
        transform={`translate(${x} ${y - restY + pivotY}) rotate(${rot}) scale(${sc}) translate(${-500} ${-pivotY})`}
      >
        <Subject subject={subject} x={500} y={restY} size={size} delay={2} color={action === "grow" && m >= 1 ? accent : undefined} />
      </g>
      {hasLabel ? <Txt x={500} y={915} size={66} delay={at(0.45)}>{label}</Txt> : null}
    </>
  );
};

// ---------------------------------------------------------------- crossed-out

const BUBBLE =
  "M280 250 H720 Q770 250 770 300 V560 Q770 610 720 610 H460 L360 700 V610 H280 Q230 610 230 560 V300 Q230 250 280 250 Z";

export const CrossedOut: React.FC<BeatProps<"crossed-out">> = ({ spec, durationInFrames: D, accent }) => {
  const { subject, label } = spec.params;
  const at = useAt(D);
  const size = fitSubject(subject, 400, 250);
  const strike = Math.max(16, at(0.3));
  return (
    <>
      <S d={BUBBLE} fill={NEON.fill} delay={0} />
      <Subject subject={subject} x={500} y={432} size={size} delay={6} />
      <S d="M500 450 m-350 0 a350 350 0 1 0 700 0 a350 350 0 1 0 -700 0" delay={strike} stroke={accent} sw={NEON.sw * 1.7} />
      <S d="M253 203 L747 697" delay={strike + 8} stroke={accent} sw={NEON.sw * 1.7} len={8} />
      {label ? (
        <Txt x={500} y={915} size={66} delay={strike + 10}>
          {label}
        </Txt>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- copy-pair

/** One person + their subject; `act` 0..1 is the subject's little action (tuck or hop). */
const Actor: React.FC<{
  subject: VisualSubject;
  fx: number;
  s: number;
  sx: number;
  sMaxW: number;
  sMaxH: number;
  act: number;
  delay: number;
  tone?: string;
  floorY: number;
}> = ({ subject, fx, s, sx, sMaxW, sMaxH, act, delay, tone, floorY }) => {
  const size = fitSubject(subject, sMaxW, sMaxH);
  const h = subjectHeight(subject, size);
  const hop = Math.sin(Math.PI * act) * 70 * s;
  if (subject === "chair-table") {
    const k = size / 770;
    return (
      <>
        <Figure x={fx} y={floorY} s={s} delay={delay} tone={tone} />
        <ChairTable x={sx - 125 * k} y={floorY - 230 * k} s={k} delay={delay + 4} tuck={act} tone={act >= 1 ? tone : undefined} />
      </>
    );
  }
  const cy = isGrounded(subject) ? floorY - h / 2 : floorY - h / 2 - 10;
  return (
    <>
      <Figure x={fx} y={floorY} s={s} delay={delay} tone={tone} />
      <g transform={`translate(0 ${-hop})`}>
        <Subject subject={subject} x={sx} y={cy} size={size} delay={delay + 4} color={act >= 1 ? tone : undefined} />
      </g>
    </>
  );
};

export const CopyPair: React.FC<BeatProps<"copy-pair">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { subject } = spec.params;
  const at = useAt(D);
  const floorY = FLOOR + 10;
  const bigAct = useRamp(at(0.18, 14), at(0.36, 26), Easing.inOut(Easing.quad));
  const smallAct = useRamp(at(0.5, 34), at(0.68, 46), Easing.inOut(Easing.quad));
  const arrowAt = at(0.38, 28);
  return (
    <>
      <Floor y={floorY} x1={40} x2={960} />
      <Actor subject={subject} fx={165} s={1.6} sx={430} sMaxW={320} sMaxH={290} act={bigAct} delay={0} floorY={floorY} />
      <Actor
        subject={subject}
        fx={680}
        s={0.92}
        sx={860}
        sMaxW={190}
        sMaxH={180}
        act={smallAct}
        delay={8}
        tone={accent}
        floorY={floorY}
      />
      <S d="M250 300 Q470 110 660 470" delay={arrowAt} stroke={accent2} sw={NEON.sw * 1.4} dash="2 26" />
      <Arrow x1={640} y1={430} x2={664} y2={478} delay={arrowAt + 6} color={accent2} head={44} />
    </>
  );
};

// ---------------------------------------------------------------- transform

export const Transform: React.FC<BeatProps<"transform">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { from, to } = spec.params;
  const at = useAt(D);
  const m0 = at(0.3, 18);
  const m = useRamp(m0, at(0.5, 32), Easing.inOut(Easing.cubic));
  const bigSize = fitSubject(from, 600, 480);
  const smallSize = fitSubject(from, 300, 380);
  const k = lerp(1, smallSize / bigSize, m);
  const x = lerp(500, 210, m);
  const arrowAt = at(0.48, 30);
  const toAt = arrowAt + 6;
  const toSize = fitSubject(to, 300, 300);
  const glow = usePop(toAt);
  const tx = 730;
  return (
    <>
      <g transform={`translate(${x} 480) scale(${k}) translate(-500 -480)`}>
        <Subject subject={from} x={500} y={480} size={bigSize} delay={0} />
      </g>
      <Arrow x1={380} y1={480} x2={520} y2={480} delay={arrowAt} color={accent} />
      <g opacity={Math.min(1, glow)}>
        <circle cx={tx} cy={480} r={190 * (0.85 + 0.15 * glow)} fill={NEON.card} />
      </g>
      <S d={`M${tx} 480 m-200 0 a200 200 0 1 0 400 0 a200 200 0 1 0 -400 0`} delay={toAt} stroke={accent2} sw={NEON.sw * 0.9} dash="2 24" />
      <Subject subject={to} x={tx} y={480} size={toSize} delay={toAt} color={accent} />
      <Rays cx={tx} cy={480} r1={222} r2={262} n={8} delay={toAt + 10} color={accent2} phase={-Math.PI / 2 + Math.PI / 8} />
    </>
  );
};

// ---------------------------------------------------------------- people-group

export const PeopleGroup: React.FC<BeatProps<"people-group">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { count, highlight, links } = spec.params;
  const at = useAt(D);
  const s = count <= 2 ? 1.6 : count === 3 ? 1.45 : count === 4 ? 1.2 : 1.02;
  const spacing = Math.min(330, 800 / (count - 1));
  const floorY = 800;
  const xs = Array.from({ length: count }, (_, k) => 500 + (k - (count - 1) / 2) * spacing);
  const feet = (k: number) => (k === highlight ? floorY - 30 : floorY);
  const sc = (k: number) => (k === highlight ? s * 1.1 : s);
  const top = (k: number) => feet(k) - 250 * sc(k);
  const linkAt = at(0.3, 18);
  const hx = xs[highlight]!;
  return (
    <>
      {xs.map((x, k) => (
        <ellipse key={`sh${k}`} cx={x} cy={feet(k) + 6} rx={95 * sc(k)} ry={18 * sc(k)} fill={k === highlight ? tint(accent, 0.25) : NEON.card} />
      ))}
      <S
        d={`M${hx} ${feet(highlight) + 6} m-${115 * sc(highlight)} 0 a${115 * sc(highlight)} ${26 * sc(highlight)} 0 1 0 ${230 * sc(highlight)} 0 a${115 * sc(highlight)} ${26 * sc(highlight)} 0 1 0 -${230 * sc(highlight)} 0`}
        delay={at(0.22, 14)}
        stroke={accent}
        sw={NEON.sw * 0.9}
      />
      {links
        ? xs.slice(0, -1).map((x, k) => {
            const x2 = xs[k + 1]!;
            const peak = Math.min(top(k), top(k + 1)) - 150;
            return (
              <S
                key={`l${k}`}
                d={`M${x} ${top(k) - 30} Q${(x + x2) / 2} ${peak} ${x2} ${top(k + 1) - 30}`}
                delay={linkAt + k * 5}
                dash="2 22"
                stroke={accent2}
                sw={NEON.sw * 1.1}
              />
            );
          })
        : null}
      {xs.map((x, k) => (
        <Figure key={k} x={x} y={feet(k)} s={sc(k)} delay={k * 5} tone={k === highlight ? accent : undefined} />
      ))}
      {!links ? <Rays cx={hx} cy={top(highlight) + 55 * sc(highlight)} r1={95 * sc(highlight)} r2={140 * sc(highlight)} n={5} delay={linkAt} color={accent2} phase={-Math.PI * 0.9} /> : null}
    </>
  );
};

// ---------------------------------------------------------------- closing-ring

export const ClosingRing: React.FC<BeatProps<"closing-ring">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { subject } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const cy = 480;
  const R = 310;
  const draw = interpolate(f, [0, 18], [0, 0.8], { ...CLAMP, easing: Easing.inOut(Easing.cubic) });
  const c0 = at(0.32, 22);
  const c1 = Math.max(c0 + 8, at(0.5, 32));
  const close = interpolate(f, [c0, c1], [0, 0.2], { ...CLAMP, easing: Easing.inOut(Easing.cubic) });
  const p = draw + close;
  const closed = p > 0.995;
  const doneAt = c1 + 2;
  const done = usePop(doneAt);
  const size = fitSubject(subject, 330, 330);
  // The gap marker blinks while the ring waits to close.
  const gapBlink = f > 18 && f < c0 ? 0.4 + 0.6 * Math.abs(Math.sin((f - 18) / 4)) : 0;
  const gapA = -Math.PI / 2 + 0.8 * Math.PI * 2;
  const gapB = -Math.PI / 2 + Math.PI * 2;
  return (
    <>
      <circle cx={500} cy={cy} r={R} fill="none" stroke={NEON.card} strokeWidth={NEON.sw * 2.4} />
      <path
        d={`M500 ${cy} m0 -${R} a${R} ${R} 0 1 1 -0.1 0`}
        pathLength={1}
        strokeDasharray={`${p} 1`}
        fill="none"
        stroke={closed ? accent : NEON.ink}
        strokeWidth={NEON.sw * 2}
        strokeLinecap="round"
      />
      <g opacity={gapBlink}>
        <path
          d={`M${500 + Math.cos(gapA) * R} ${cy + Math.sin(gapA) * R} A${R} ${R} 0 0 1 ${500 + Math.cos(gapB) * R} ${cy + Math.sin(gapB) * R}`}
          fill="none"
          stroke={accent2}
          strokeWidth={NEON.sw * 0.8}
          strokeDasharray="6 16"
          strokeLinecap="round"
        />
      </g>
      {f >= doneAt ? (
        <>
          <g opacity={Math.min(1, done)} transform={`translate(500 ${cy}) scale(${0.6 + 0.4 * done}) translate(-500 ${-cy})`}>
            <circle cx={500} cy={cy} r={R - 40} fill={tint(accent, 0.12)} />
          </g>
          <Subject subject={subject} x={500} y={cy} size={size} delay={doneAt} color={accent} />
          <Rays cx={500} cy={cy} r1={R + 40} r2={R + 95} n={12} delay={doneAt} color={accent2} />
        </>
      ) : null}
    </>
  );
};
