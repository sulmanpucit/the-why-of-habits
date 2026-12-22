/**
 * Bean characters: original sticker-style hosts. Mia (orange, pink bow) asks; Leo (blue, round
 * glasses, hair swoop) explains. The mouth follows the speaker's own loudness envelope, eyes blink
 * on a seeded schedule, the listener nods on the other's sentence beats, the speaker leans in on a
 * spring, and every own word gives the body a small squash-and-stretch kick.
 */
import React from "react";
import { interpolate, spring } from "remotion";
import { type Dialogue, frameAt, mouthAt, type Speaker } from "../data";
import { blink, bump, CLAMP, idle } from "./motion";
import { POP, SPEAKER, SWATCH } from "./palette";
import { StickerPath } from "./Sticker";

export interface BeanPose {
  talk: number;
  lean: number;
  lid: number;
  nod: number;
  kick: number;
  brow: number;
  gesture: number;
  breathe: number;
  /** Entrance: 0 hidden below, 1 landed (spring with overshoot). */
  enter: number;
  enterV: number;
}

const GEO = {
  mia: { w: 330, h: 400 },
  leo: { w: 310, h: 452 },
} as const;

const bodyPath = (w: number, h: number) => {
  const T = 480 - h;
  const L = 200 - w / 2;
  const R = 200 + w / 2;
  return (
    `M200 ${T} C${200 + w * 0.42} ${T} ${R} ${T + h * 0.22} ${R} ${T + h * 0.52} ` +
    `C${R} ${T + h * 0.86} ${200 + w * 0.36} 480 200 480 C${200 - w * 0.36} 480 ${L} ${T + h * 0.86} ${L} ${T + h * 0.52} ` +
    `C${L} ${T + h * 0.22} ${200 - w * 0.42} ${T} 200 ${T} Z`
  );
};

const Arm: React.FC<{ x: number; y: number; angle: number; len: number; fill: string; shade: string }> = ({
  x,
  y,
  angle,
  len,
  fill,
  shade,
}) => {
  const a = (angle * Math.PI) / 180;
  const hx = x + Math.sin(a) * len;
  const hy = y + Math.cos(a) * len;
  const mx = x + Math.sin(a) * len * 0.5 + Math.cos(a) * 14;
  const my = y + Math.cos(a) * len * 0.5 - Math.sin(a) * 14;
  const d = `M${x} ${y} Q${mx} ${my} ${hx} ${hy}`;
  return (
    <g>
      <path d={d} stroke={POP.white} strokeWidth={66} strokeLinecap="round" fill="none" />
      <path d={d} stroke={POP.ink} strokeWidth={46} strokeLinecap="round" fill="none" />
      <path d={d} stroke={fill} strokeWidth={26} strokeLinecap="round" fill="none" />
      <circle cx={hx} cy={hy} r={26} fill={shade} stroke={POP.ink} strokeWidth={10} />
      <circle cx={hx - 6} cy={hy - 7} r={15} fill={fill} />
    </g>
  );
};

export const Bean: React.FC<{ who: Speaker; pose: BeanPose; facing: 1 | -1; size?: number; style?: React.CSSProperties }> = ({
  who,
  pose,
  facing,
  size = 420,
  style,
}) => {
  const { w, h } = GEO[who];
  const sw = SPEAKER[who];
  const T = 480 - h;
  const d = bodyPath(w, h);

  // Entrance squash: stretch while falling fast, squash on the overshoot landing.
  const vel = pose.enter < 1 ? Math.min(0.25, Math.max(0, pose.enterV * 2.2)) : 0;
  const kick = pose.kick;
  const sy = (1 + vel + kick * 0.045 - pose.nod * 0.035 + pose.breathe * 0.012) * (1 - Math.max(0, pose.enter - 1) * 0.6);
  const sx = (1 - vel * 0.6 - kick * 0.03 + pose.nod * 0.025 - pose.breathe * 0.008) * (1 + Math.max(0, pose.enter - 1) * 0.5);
  const lean = facing * pose.lean * 7;
  const dropY = (1 - Math.min(1, pose.enter)) * 700;

  const eyeY = T + h * 0.37 + pose.nod * 12;
  const look = facing * (8 + pose.lean * 10);
  const eyes = [200 - w * 0.17 + look, 200 + w * 0.17 + look];
  const mouthY = T + h * 0.6 + pose.nod * 14;
  const mx = 200 + look * 0.8;

  const open = pose.talk;
  const mw = 30 + open * 12;
  const mh = 6 + open * 58;

  const shoulderY = T + h * 0.64;
  const restA = 38;
  const near = facing === 1 ? 1 : 0; // arm nearest the other character
  const armA = (side: number) => {
    const gesturing = side === near;
    const up = gesturing ? pose.gesture * 85 + kick * 12 : pose.gesture * 12;
    return restA + up;
  };

  return (
    <svg
      viewBox="-60 -90 520 610"
      width={size}
      height={(size * 610) / 520}
      style={{ overflow: "visible", ...style }}
    >
      {/* ground shadow */}
      <ellipse cx={200} cy={490} rx={w * 0.46 * (1 - dropY / 1400)} ry={17} fill={POP.ink} opacity={0.14} />
      <g transform={`translate(0 ${-dropY}) translate(200 480) rotate(${lean}) scale(${sx} ${sy}) translate(-200 -480)`}>
        {/* arms sit behind the body so only the forearm shows */}
        {[0, 1].map((side) => {
          const x = side ? 200 + w * 0.44 : 200 - w * 0.44;
          const ang = armA(side) * (side ? 1 : -1);
          return <Arm key={side} x={x} y={shoulderY} angle={ang} len={118} fill={sw.fill} shade={sw.shade} />;
        })}
        {who === "leo" ? (
          <StickerPath
            d={`M168 ${T + 22} C160 ${T - 40} 236 ${T - 70} 262 ${T - 22} C244 ${T - 36} 214 ${T - 22} 222 ${T + 16} Z`}
            fill={SWATCH.blue.fill}
            shade={SWATCH.blue.shade}
            outline={8}
            halo={9}
            shadow={false}
            shadeOffset={[-5, -7]}
          />
        ) : null}
        <StickerPath
          d={d}
          fill={sw.fill}
          shade={sw.shade}
          shadeOffset={[-16, -20]}
          gloss={[
            `M${200 - w * 0.32} ${T + h * 0.3} Q${200 - w * 0.3} ${T + h * 0.1} ${200 - w * 0.1} ${T + h * 0.05}`,
            `M${200 - w * 0.37} ${T + h * 0.42} L${200 - w * 0.37} ${T + h * 0.43}`,
          ]}
          glossWidth={15}
        />
        {/* cheeks */}
        {[-1, 1].map((k) => (
          <ellipse
            key={k}
            cx={mx + k * w * 0.3}
            cy={mouthY - 14}
            rx={24}
            ry={13}
            fill={POP.pink}
            opacity={0.38 + kick * 0.2}
          />
        ))}
        {/* eyes */}
        {eyes.map((ex, i) => (
          <g key={i}>
            {pose.lid > 0.25 ? (
              <g transform={`translate(${ex} ${eyeY}) scale(1 ${pose.lid})`}>
                <ellipse rx={19} ry={27} fill={POP.ink} />
                <circle cx={-6} cy={-10} r={6.5} fill={POP.white} />
                <circle cx={6} cy={8} r={2.8} fill={POP.white} />
              </g>
            ) : (
              <path
                d={`M${ex - 20} ${eyeY - 2} Q${ex} ${eyeY + 14} ${ex + 20} ${eyeY - 2}`}
                stroke={POP.ink}
                strokeWidth={9}
                fill="none"
                strokeLinecap="round"
              />
            )}
            {who === "mia" ? (
              <path
                d={`M${ex + (i ? 16 : -16)} ${eyeY - 22} l${i ? 14 : -14} ${-12}`}
                stroke={POP.ink}
                strokeWidth={7}
                strokeLinecap="round"
                opacity={pose.lid > 0.25 ? 1 : 0}
              />
            ) : null}
            {/* brows */}
            <path
              d={`M${ex - 20} ${eyeY - 46 - pose.brow * 16 + (i ? 4 : -4) * pose.brow} Q${ex} ${eyeY - 58 - pose.brow * 18} ${
                ex + 20
              } ${eyeY - 46 - pose.brow * 16 + (i ? -4 : 4) * pose.brow}`}
              stroke={POP.ink}
              strokeWidth={10}
              fill="none"
              strokeLinecap="round"
            />
          </g>
        ))}
        {who === "leo" ? (
          <g fill="none" stroke={POP.ink} strokeWidth={10}>
            {eyes.map((ex, i) => (
              <circle key={i} cx={ex} cy={eyeY + 2} r={44} fill={POP.white} fillOpacity={0.22} />
            ))}
            <path d={`M${eyes[0]! + 44} ${eyeY - 4} Q${(eyes[0]! + eyes[1]!) / 2} ${eyeY - 16} ${eyes[1]! - 44} ${eyeY - 4}`} />
            <path d={`M${eyes[0]! + 10 - 30} ${eyeY - 26} l14 -6`} stroke={POP.white} strokeWidth={7} strokeLinecap="round" />
          </g>
        ) : null}
        {/* mouth */}
        {open < 0.07 ? (
          <path
            d={`M${mx - 30} ${mouthY - 4} Q${mx} ${mouthY + (who === "mia" ? 24 : 16)} ${mx + 30} ${mouthY - 4}`}
            stroke={POP.ink}
            strokeWidth={10}
            fill="none"
            strokeLinecap="round"
          />
        ) : (
          <g>
            <path
              d={`M${mx - mw} ${mouthY - 6} Q${mx} ${mouthY - 12} ${mx + mw} ${mouthY - 6} Q${mx + mw * 0.95} ${
                mouthY + mh
              } ${mx} ${mouthY + mh} Q${mx - mw * 0.95} ${mouthY + mh} ${mx - mw} ${mouthY - 6} Z`}
              fill={POP.mouth}
              stroke={POP.ink}
              strokeWidth={9}
              strokeLinejoin="round"
            />
            {mh > 22 ? <ellipse cx={mx + 4} cy={mouthY + mh - 10} rx={mw * 0.5} ry={Math.min(12, mh * 0.22)} fill={POP.tongue} /> : null}
            <path d={`M${mx - mw * 0.6} ${mouthY - 4} H${mx + mw * 0.6}`} stroke={POP.white} strokeWidth={6} strokeLinecap="round" />
          </g>
        )}
        {who === "mia" ? (
          <g transform={`translate(${200 + w * 0.26} ${T + 26}) rotate(${-16 + kick * 10})`}>
            <StickerPath d="M0 0 L-58 -34 Q-70 0 -58 34 Z" fill={POP.pink} shade={POP.pinkDark} outline={8} halo={8} shadow={false} shadeOffset={[-4, -6]} />
            <StickerPath d="M0 0 L58 -34 Q70 0 58 34 Z" fill={POP.pink} shade={POP.pinkDark} outline={8} halo={8} shadow={false} shadeOffset={[-4, -6]} />
            <circle r={17} fill={POP.pink} stroke={POP.ink} strokeWidth={8} />
            <path d="M-50 -18 L-40 -12" stroke={POP.white} strokeWidth={6} strokeLinecap="round" />
          </g>
        ) : null}
      </g>
    </svg>
  );
};

/** Computes a Bean's pose from the dialogue at `frame`. */
export function beanPose(d: Dialogue, who: Speaker, frame: number, fps: number, enterAt = 0): BeanPose {
  const own = d.lines.filter((l) => l.speaker === who);
  const other = d.lines.filter((l) => l.speaker !== who);
  const ms = (frame / fps) * 1000;

  let lean = 0;
  let gesture = 0;
  let brow = 0;
  for (const l of own) {
    const s = frameAt(l.startMs, fps) - 5;
    const e = frameAt(l.endMs, fps) + 3;
    if (frame < s - 2 || frame > e + 40) continue;
    const inn = spring({ frame: frame - s, fps, config: { damping: 11, stiffness: 120, mass: 0.8 } });
    const out = spring({ frame: frame - e, fps, config: { damping: 14, stiffness: 90 } });
    const v = inn * (1 - out);
    lean = Math.max(lean, v);
    const question = /\?$/.test(l.text.trim());
    gesture = Math.max(gesture, v * (l.card ? 1 : question ? 0.75 : 0.45));
    brow = Math.max(brow, v * (question ? 1 : 0.25));
  }

  const ownOnsets = own.flatMap((l) => l.words.map((w) => frameAt(w.startMs, fps)));
  const nodOnsets = other.flatMap((l) =>
    l.words.filter((w, i) => /[.?!]$/.test(w.display) || i % 5 === 3).map((w) => frameAt(w.startMs, fps) + 3),
  );
  const listening = other.some((l) => ms >= l.startMs - 200 && ms <= l.endMs + 400);
  const enter = spring({ frame: frame - enterAt, fps, config: { damping: 10, stiffness: 110, mass: 0.9 } });
  const enterPrev = spring({ frame: frame - 1 - enterAt, fps, config: { damping: 10, stiffness: 110, mass: 0.9 } });

  return {
    talk: mouthAt(d, who, frame),
    lean,
    lid: blink(frame, `blink:${who}`, fps),
    nod: listening ? bump(frame, nodOnsets, 14) : 0,
    kick: bump(frame, ownOnsets, 8),
    brow,
    gesture,
    breathe: idle(frame, who, 70),
    enter,
    enterV: enter - enterPrev,
  };
}

export const enterOpacity = (frame: number, at: number) => interpolate(frame, [at, at + 2], [0, 1], CLAMP);
