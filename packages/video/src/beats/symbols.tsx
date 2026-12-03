/**
 * Symbol beats: an eye, a kinetic word, a pulsing icon and a nagging notification.
 * Every visible element comes from spec.params; timing scales with durationInFrames.
 */
import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { NEON } from "@pe/core";
import { NEON_FONT } from "../fonts";
import {
  beatRandom,
  CLAMP,
  fitSubject,
  Pill,
  Pop,
  Rays,
  Ripple,
  S,
  Subject,
  tint,
  Txt,
  useAt,
  usePop,
  type BeatProps,
} from "../neon/prims";

// ---------------------------------------------------------------- eye

const EYE = "M130 470 Q500 110 870 470 Q500 830 130 470 Z";

export const EyeBeat: React.FC<BeatProps<"eye">> = ({ spec, index, durationInFrames: D, accent, accent2 }) => {
  const { mode, label } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const cy = label ? 450 : 480;
  const lid = (a: number) =>
    interpolate(f, [a, a + 4, a + 7, a + 11], [1, 0.06, 0.06, 1], { ...CLAMP, easing: Easing.inOut(Easing.quad) });
  let open = 1;
  if (mode === "blink") open = Math.min(lid(at(0.3, 18)), D > 70 ? lid(at(0.66, 46)) : 1);
  if (mode === "close") open = interpolate(f, [at(0.3, 18), at(0.3, 18) + 8], [1, 0.05], { ...CLAMP, easing: Easing.in(Easing.quad) });
  const look = mode === "watch" ? Math.sin(Math.max(0, f - at(0.2, 12)) / 11) * 150 * Math.min(1, Math.max(0, (f - at(0.2, 12)) / 10)) : 0;
  const zAt = at(0.45, 30);
  const clip = `eye-clip-${index}`;
  return (
    <>
      <g transform={`translate(0 ${cy - 470})`}>
        {/* lashes ride the upper lid */}
        <g transform={`translate(500 470) scale(1 ${open}) translate(-500 -470)`} opacity={open < 0.2 ? 0 : 1}>
          {[-2, -1, 0, 1, 2].map((k) => {
            const a = -Math.PI / 2 + k * 0.33;
            const x0 = 500 + Math.cos(a) * 300;
            const y0 = 470 + Math.sin(a) * 210 + 10;
            return <S key={k} d={`M${x0} ${y0} l${Math.cos(a) * 70} ${Math.sin(a) * 70}`} delay={10 + Math.abs(k) * 2} len={6} />;
          })}
        </g>
        <defs>
          <clipPath id={clip}>
            <path d={EYE} transform={`translate(500 470) scale(1 ${open}) translate(-500 -470)`} />
          </clipPath>
        </defs>
        <g
          transform={`translate(500 470) scale(1 ${open}) translate(-500 -470)`}
          opacity={interpolate(open, [0.05, 0.25], [0, 1], CLAMP)}
        >
          <S d={EYE} fill={NEON.fill} delay={0} />
        </g>
        {/* shut lid: a soft downward arc with lashes, drawn as the eye closes */}
        <g opacity={interpolate(open, [0.05, 0.3], [1, 0], CLAMP)}>
          <path d="M150 470 Q500 700 850 470" fill="none" stroke={NEON.ink} strokeWidth={NEON.sw * 1.4} strokeLinecap="round" />
          {[-2, -1, 0, 1, 2].map((k) => {
            const t = 0.5 + k * 0.17;
            const bx = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 500 + t * t * 850;
            const by = (1 - t) * (1 - t) * 470 + 2 * (1 - t) * t * 700 + t * t * 470;
            return (
              <path
                key={k}
                d={`M${bx} ${by} l${k * 18} 62`}
                stroke={NEON.ink}
                strokeWidth={NEON.sw}
                strokeLinecap="round"
              />
            );
          })}
        </g>
        <g clipPath={`url(#${clip})`} opacity={interpolate(open, [0.1, 0.35], [0, 1], CLAMP)}>
          <Pop delay={6} cx={500} cy={470}>
            <circle cx={500 + look} cy={470} r={132} fill={tint(accent, 0.25)} stroke={accent} strokeWidth={NEON.sw * 1.2} />
            <circle cx={500 + look * 1.05} cy={470} r={62} fill={accent} />
            <circle cx={540 + look * 1.05} cy={432} r={24} fill="#fff" opacity={0.9} />
          </Pop>
        </g>
        {mode === "watch" ? (
          <>
            <S d="M110 250 l-50 -50" delay={at(0.3, 16)} stroke={accent2} len={6} />
            <S d="M890 250 l50 -50" delay={at(0.3, 16) + 2} stroke={accent2} len={6} />
            <S d="M90 470 h-60" delay={at(0.3, 16) + 4} stroke={accent2} len={6} />
            <S d="M910 470 h60" delay={at(0.3, 16) + 6} stroke={accent2} len={6} />
          </>
        ) : null}
        {mode === "close" ? (
          <>
            <Txt x={640} y={330} size={130} delay={zAt} color={accent2}>
              Z
            </Txt>
            <Txt x={750} y={210} size={100} delay={zAt + 6} color={accent2}>
              Z
            </Txt>
            <Txt x={840} y={110} size={74} delay={zAt + 12} color={accent2}>
              Z
            </Txt>
          </>
        ) : null}
      </g>
      {label ? (
        <Txt x={500} y={880} size={66} delay={at(0.4, 20)}>
          {label}
        </Txt>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------- kinetic-word

const Letter: React.FC<{ ch: string; x: number; y: number; size: number; delay: number; color: string }> = ({ ch, x, y, size, delay, color }) => {
  const p = usePop(delay);
  return (
    <text
      x={x}
      y={y + (1 - p) * 50}
      fontSize={size}
      textAnchor="middle"
      fontFamily={NEON_FONT}
      fontWeight={700}
      fill={color}
      opacity={Math.min(1, Math.max(0, p))}
    >
      {ch}
    </text>
  );
};

export const KineticWord: React.FC<BeatProps<"kinetic-word">> = ({ spec, seed, index, durationInFrames: D, accent, accent2 }) => {
  const { word, tag } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const letters = word.toUpperCase().split("");
  const n = letters.length;
  const advance = Math.min(168, 860 / n);
  const size = Math.min(160, advance * 1.2);
  const x0 = 500 - (advance * (n - 1)) / 2;
  const y = tag ? 600 : 560;
  const start = at(0.12, 6);
  const stagger = Math.max(2, Math.min(4, Math.round(at(0.35) / n)));
  const done = start + n * stagger;
  // Seeded: which letter (if any) glows in the accent.
  const hot = Math.floor(beatRandom(seed, index, "hot") * n);
  const breathe = 1 + 0.03 * Math.sin(Math.max(0, f - done) / 6) * Math.min(1, Math.max(0, (f - done) / 8));
  const w = advance * n;
  return (
    <>
      {tag ? <Pill x={500} y={250} text={tag.toUpperCase()} size={54} color={accent} delay={0} /> : null}
      <g transform={`translate(500 ${y - size * 0.35}) scale(${breathe}) translate(-500 ${-(y - size * 0.35)})`}>
        {letters.map((ch, i) => (
          <Letter
            key={i}
            ch={ch}
            x={x0 + i * advance}
            y={y}
            size={size}
            delay={start + i * stagger}
            color={i === hot && n > 2 ? accent : NEON.label}
          />
        ))}
      </g>
      <S
        d={`M${500 - w / 2 - 10} ${y + 80} Q500 ${y + 130} ${500 + w / 2 + 10} ${y + 70}`}
        delay={done + 2}
        stroke={accent2}
        sw={NEON.sw * 1.8}
      />
      {[-0.62, -0.38, -0.14].map((t, k) => {
        const a = Math.PI * t;
        const ox = 500 + w / 2 - advance * 0.15;
        const oy = y - size * 0.78;
        return (
          <S
            key={k}
            d={`M${ox + Math.cos(a) * 40} ${oy + Math.sin(a) * 40} L${ox + Math.cos(a) * 95} ${oy + Math.sin(a) * 95}`}
            delay={done + 6 + k * 2}
            stroke={accent}
            sw={NEON.sw * 1.3}
            len={6}
          />
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------- icon-pulse

const HEART = "M500 760 C220 580 220 330 390 330 C450 330 485 365 500 405 C515 365 550 330 610 330 C780 330 780 580 500 760 Z";

export const IconPulse: React.FC<BeatProps<"icon-pulse">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { subject, rays } = spec.params;
  const f = useCurrentFrame();
  const at = useAt(D);
  const drawn = NEON.drawFrames + 6;
  const beat = f > drawn ? 1 + 0.07 * Math.pow(Math.max(0, Math.sin((f - drawn) / 3.6)), 3) : 1;
  const cy = 500;
  const size = fitSubject(subject, 460, 440);
  return (
    <>
      <Ripple cx={500} cy={cy} r0={230} r1={460} start={at(0.25, 16)} period={26} color={accent2} />
      <g transform={`translate(500 ${cy}) scale(${beat}) translate(-500 ${-cy})`}>
        {subject === "Heart" ? (
          <g transform="translate(0 -45)">
            <S d={HEART} fill={accent} stroke={accent} delay={2} len={NEON.drawFrames * 1.5} />
          </g>
        ) : (
          <>
            <circle cx={500} cy={cy} r={265} fill={NEON.card} />
            <Subject subject={subject} x={500} y={cy} size={size} delay={2} color={accent} />
          </>
        )}
      </g>
      {rays ? <Rays cx={500} cy={cy} r1={320} r2={400} n={8} delay={at(0.3, 18)} color={accent} /> : null}
    </>
  );
};

// ---------------------------------------------------------------- notification-badge

export const NotificationBadge: React.FC<BeatProps<"notification-badge">> = ({ spec, durationInFrames: D, accent, accent2 }) => {
  const { subject, count } = spec.params;
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = useAt(D);
  const a = at(0.2, 14);
  const b = Math.max(a + 1, at(0.7, 40));
  // The count steps 1..count evenly across [a, b]; each step re-pops the badge.
  const p = interpolate(f, [a, b], [0, 1], CLAMP);
  const step = Math.min(count - 1, Math.floor(p * count));
  const stepStart = a + (step * (b - a)) / count;
  const bump = spring({ frame: f - Math.ceil(stepStart), fps, config: { damping: 9 } });
  const badgeScale = f >= a ? 1 + 0.25 * (1 - bump) : 1;
  const env = interpolate(f, [8, 14], [0, 1], CLAMP);
  const swing = Math.sin(f / 2.1) * 13 * env;
  const size = fitSubject(subject, 520, 520);
  const vib = interpolate(Math.abs(Math.sin(f / 2.1)), [0.5, 1], [0, 1], CLAMP) * env;
  return (
    <>
      <g transform={`rotate(${swing} 470 240)`}>
        <Subject subject={subject} x={470} y={510} size={size} delay={0} />
      </g>
      <g opacity={vib}>
        <S d="M150 400 q-45 90 0 180" delay={8} len={6} stroke={accent2} />
        <S d="M95 360 q-65 130 0 260" delay={10} len={6} stroke={accent2} />
        <S d="M790 470 q45 90 0 180" delay={8} len={6} stroke={accent2} />
        <S d="M845 430 q65 130 0 260" delay={10} len={6} stroke={accent2} />
      </g>
      <Pop delay={a - 4} cx={720} cy={280}>
        <g transform={`translate(720 280) scale(${badgeScale}) translate(-720 -280)`}>
          <circle cx={720} cy={280} r={100} fill={accent} />
          <text x={720} y={322} fontSize={120} textAnchor="middle" fontFamily={NEON_FONT} fontWeight={700} fill="#FFFFFF">
            {String(step + 1)}
          </text>
        </g>
      </Pop>
    </>
  );
};
