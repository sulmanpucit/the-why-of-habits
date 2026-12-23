/**
 * Sal: the explainer, drawn from the owner's measured face map (sal-face.json). Head-centred SVG
 * (0,0 between the eyes), same pose shape as Man so it drops into SkitScene. Soft shading uses blur
 * filters; stubble is a seeded turbulence texture masked to the beard area (deterministic in Chrome).
 */
import React from "react";
import type { Look } from "./looks";
import { restPose, type WomanPose } from "./Woman";
import face from "./sal-face.json";

const P = face.palette;
const L = face.landmarks_svg;

export interface SalLook extends Look {
  stubble: string;
}

export const SAL_LOOKS: SalLook[] = [
  {
    id: "teal-tee",
    hairStyle: "pixie",
    hair: P.hair,
    brows: P.brow,
    glasses: "rect",
    frames: "#2B2420",
    earrings: false,
    stubble: P.stubble,
    top: { style: "sweater", main: P.tee, inner: P.tee, accent: P.teeShade },
  },
];

/** deterministic hash in [0,1) for strand/wisp variation */
const h = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const f = (n: number) => n.toFixed(1);

// ---------------------------------------------------------------- static shapes from the face map
const FACE =
  "M0 -140 C-56 -140 -94 -116 -96 -70 C-98 -40 -98 -10 -94 24 C-90 56 -84 76 -70 96 C-56 116 -32 132 0 134 C32 132 56 116 70 96 C84 76 90 56 94 24 C98 -10 98 -40 96 -70 C94 -116 56 -140 0 -140 Z";

const HAIR =
  "M-95 -28 C-99 -60 -103 -100 -112 -140 C-124 -192 -86 -228 -30 -236 C24 -244 86 -232 115 -200 C131 -180 129 -150 119 -128 C110 -100 103 -62 96 -28 " +
  "L93 -40 C93 -80 93 -100 81 -112 C66 -126 40 -132 0 -133 C-40 -132 -66 -126 -81 -112 C-93 -100 -93 -80 -93 -40 Z";

const BEARD =
  "M-94 -8 C-91 40 -81 80 -61 108 C-41 130 -20 137 0 137 C20 137 41 130 61 108 C81 80 91 40 94 -8 L86 4 C82 36 72 56 54 62 C46 50 30 43 14 43 Q0 41 -14 43 C-30 43 -46 50 -54 62 C-72 56 -82 36 -86 4 Z";

/** strands sweeping up and outward from the hairline */
const STRANDS = Array.from({ length: 30 }, (_, i) => {
  const u = i / 29;
  const bx = lerp(-92, 94, u) + (h(i) - 0.5) * 8;
  const by = -112 - 22 * Math.sin(u * Math.PI) + (h(i + 40) - 0.5) * 6;
  const lean = (u - 0.45) * 50 + (h(i + 80) - 0.5) * 16;
  const tx = bx + lean;
  const ty = -176 - 40 * Math.sin(u * Math.PI) + (h(i + 120) - 0.5) * 14;
  return { d: `M${f(bx)} ${f(by)} Q${f(bx + lean * 0.2)} ${f((by + ty) / 2 - 6)} ${f(tx)} ${f(ty)}`, light: h(i + 160) > 0.5, w: 2 + h(i + 200) * 2.5 };
});

/** fine tapered wisps along the outer edge of the hair mass */
const WISPS = Array.from({ length: 46 }, (_, i) => {
  const a = ((172 - (i * 164) / 45) * Math.PI) / 180;
  const cx = 3 + Math.cos(a) * 121;
  const cy = -128 - Math.sin(a) * 103;
  const len = 4 + h(i + 300) * 8;
  const out = a - 0.25 + h(i + 340) * 0.5 - (Math.cos(a) > 0 ? 0.15 : -0.15);
  const tx = cx + Math.cos(out) * len;
  const ty = cy - Math.sin(out) * len;
  const nx = -Math.sin(a) * 2.2;
  const ny = -Math.cos(a) * 2.2;
  return `M${f(cx - nx)} ${f(cy - ny)} L${f(tx)} ${f(ty)} L${f(cx + nx)} ${f(cy + ny)} Z`;
}).join(" ");

const browPath = (s: number, lift: number) => {
  const y = (v: number) => f(v - lift);
  const x = (v: number) => f(v * s);
  return `M${x(13)} ${y(-42)} L${x(14)} ${y(-58)} C${x(30)} ${y(-63)} ${x(55)} ${y(-63)} ${x(70)} ${y(-58)} C${x(76)} ${y(-56)} ${x(80)} ${y(-51)} ${x(80)} ${y(-45)} C${x(66)} ${y(-47)} ${x(40)} ${y(-45)} ${x(13)} ${y(-42)} Z`;
};

export const Sal: React.FC<{ look?: SalLook; pose?: WomanPose; id?: string }> = ({ look = SAL_LOOKS[0]!, pose = restPose, id = "sal" }) => {
  const { mouth, blink, tilt, gaze, brow } = pose;
  const lid = Math.min(1, Math.max(0, blink));
  const open = Math.min(1, Math.max(0, mouth));
  const gx = gaze * 5;
  const lift = brow * 8;
  const my = L.mouth.y;
  const mw = L.mouth.halfWidth * (1 - 0.12 * open);
  const drop = open * 20;

  const eye = (cx: number, cy: number, s: number) => {
    // s = -1 for the viewer-left eye (outer corner on the left)
    const ox = cx + 22 * s;
    const ix = cx - 21 * s;
    const up = lerp(cy - 15, cy + 8, lid);
    const almond = `M${f(ix)} ${f(cy + 2)} C${f(ix + 7 * s)} ${f(up)} ${f(ox - 8 * s)} ${f(up - 1)} ${f(ox)} ${f(cy)} C${f(ox - 9 * s)} ${f(cy + 10)} ${f(ix + 9 * s)} ${f(cy + 11)} ${f(ix)} ${f(cy + 2)} Z`;
    const upper = `M${f(ix)} ${f(cy + 2)} C${f(ix + 7 * s)} ${f(up)} ${f(ox - 8 * s)} ${f(up - 1)} ${f(ox)} ${f(cy)} l${f(4 * s)} ${f(-1.5)}`;
    return (
      <g key={s}>
        {/* socket shade and dark circle under the eye */}
        <ellipse cx={cx} cy={cy - 2} rx={32} ry={19} fill={P.skinShade} opacity={0.6} filter={`url(#${id}-blur6)`} />
        <ellipse cx={cx + 2 * s} cy={cy + 13} rx={20} ry={6} fill={P.underEye} opacity={0.45} filter={`url(#${id}-blur3)`} />
        <clipPath id={`${id}-eye${s}`}>
          <path d={almond} />
        </clipPath>
        <g clipPath={`url(#${id}-eye${s})`}>
          <rect x={cx - 24} y={cy - 16} width={48} height={32} fill="#F6EEE6" />
          <circle cx={cx + gx} cy={cy + 1} r={12} fill={`url(#${id}-iris)`} />
          <circle cx={cx + gx} cy={cy + 1} r={5.4} fill="#120A06" />
          <circle cx={cx + gx + 3.5} cy={cy - 3} r={2.4} fill="#fff" opacity={0.95} />
          {/* lid shadow on the eyeball */}
          <path d={`M${cx - 24} ${up - 2} Q${cx} ${up + 5} ${cx + 24} ${up - 2} L${cx + 24} ${up - 12} L${cx - 24} ${up - 12} Z`} fill="#000" opacity={0.18} />
        </g>
        {/* upper lash line, lid crease */}
        <path d={upper} stroke="#1A0F0A" strokeWidth={4.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {lid < 0.7 ? (
          <path d={`M${f(ix + 2 * s)} ${f(cy - 6)} C${f(ix + 8 * s)} ${f(up - 7)} ${f(ox - 8 * s)} ${f(up - 8)} ${f(ox + 1 * s)} ${f(cy - 5)}`} stroke={P.skinDeep} strokeWidth={2.2} fill="none" opacity={0.55} strokeLinecap="round" />
        ) : null}
        <path d={`M${f(ix + 4 * s)} ${f(cy + 7)} Q${f(cx)} ${f(cy + 11)} ${f(ox - 3 * s)} ${f(cy + 4)}`} stroke="#6A3A2A" strokeWidth={1.8} fill="none" opacity={0.55} />
      </g>
    );
  };

  return (
    <g>
      <defs>
        <radialGradient id={`${id}-face`} cx="0.47" cy="0.4" r="0.66">
          <stop offset="0" stopColor={P.skinLight} />
          <stop offset="0.62" stopColor={P.skin} />
          <stop offset="1" stopColor={P.skinShade} />
        </radialGradient>
        <linearGradient id={`${id}-hair`} x1="0.3" y1="1" x2="0.55" y2="0">
          <stop offset="0" stopColor={P.hairDark} />
          <stop offset="0.45" stopColor={P.hair} />
          <stop offset="1" stopColor="#6A4D3B" />
        </linearGradient>
        <radialGradient id={`${id}-iris`} cx="0.4" cy="0.35" r="0.65">
          <stop offset="0" stopColor={P.irisLight} />
          <stop offset="1" stopColor={P.iris} />
        </radialGradient>
        <linearGradient id={`${id}-tee`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.teeShade} />
          <stop offset="0.3" stopColor={P.tee} />
          <stop offset="0.62" stopColor={P.teeLight} />
          <stop offset="1" stopColor={P.teeShade} />
        </linearGradient>
        <radialGradient id={`${id}-ear`} cx="0.6" cy="0.5" r="0.6">
          <stop offset="0" stopColor={P.skinShade} />
          <stop offset="1" stopColor={P.skin} />
        </radialGradient>
        <filter id={`${id}-blur3`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id={`${id}-blur6`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={`${id}-blur1`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
        <filter id={`${id}-stub`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="1" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.13  0 0 0 0 0.09  3.2 0 0 0 -1.25" />
        </filter>
        <mask id={`${id}-beard`} maskUnits="userSpaceOnUse" x="-140" y="-60" width="280" height="220">
          <path d={BEARD} fill="#fff" filter={`url(#${id}-blur6)`} />
        </mask>
        <clipPath id={`${id}-faceclip`}>
          <path d={FACE} />
        </clipPath>
      </defs>

      <g transform={`rotate(${tilt * 0.4} 0 300)`}>
        {/* tee */}
        <path d="M-216 620 L-212 300 C-206 222 -132 180 -60 170 L60 170 C132 180 206 222 212 300 L216 620 Z" fill={`url(#${id}-tee)`} />
        <path d="M-150 250 C-160 330 -166 460 -168 620" stroke={P.teeShade} strokeWidth={6} fill="none" opacity={0.35} />
        <path d="M150 250 C160 330 166 460 168 620" stroke={P.teeShade} strokeWidth={6} fill="none" opacity={0.35} />
        {/* neck */}
        <path d="M-60 80 L-62 176 C-40 204 40 204 62 176 L60 80 Z" fill={P.skinShade} />
        <path d="M-30 120 L-32 190 C-10 200 10 200 32 190 L30 120 Z" fill={P.skin} opacity={0.6} filter={`url(#${id}-blur6)`} />
        <path d="M-62 176 C-40 204 40 204 62 176 L62 168 C40 190 -40 190 -62 168 Z" fill={P.skinShade} opacity={0.5} />
        {/* crew collar */}
        <path d="M-74 168 C-54 222 54 222 74 168 L62 166 C44 204 -44 204 -62 166 Z" fill={P.teeShade} />
        <path d="M-66 172 C-46 212 46 212 66 172" stroke={P.teeLight} strokeWidth={2} fill="none" opacity={0.5} />

        <g transform={`rotate(${tilt} 0 80)`}>
          {/* jaw shadow on the neck */}
          <ellipse cx={0} cy={118} rx={62} ry={26} fill={P.skinDeep} opacity={0.55} filter={`url(#${id}-blur6)`} />
          {/* ears */}
          {[-1, 1].map((s) => (
            <g key={s} transform={`scale(${s} 1)`}>
              <path d="M94 -38 C112 -48 125 -30 123 -6 C121 20 112 42 96 40 Z" fill={`url(#${id}-ear)`} />
              <path d="M102 -26 C114 -28 117 -8 112 10 C110 20 104 26 99 24" stroke={P.skinDeep} strokeWidth={3} fill="none" opacity={0.55} strokeLinecap="round" />
            </g>
          ))}
          {/* face */}
          <path d={FACE} fill={`url(#${id}-face)`} />
          <g clipPath={`url(#${id}-faceclip)`}>
            {/* cheekbone highlights and side shading */}
            <ellipse cx={-54} cy={2} rx={24} ry={16} fill={P.skinLight} opacity={0.5} filter={`url(#${id}-blur6)`} />
            <ellipse cx={54} cy={2} rx={24} ry={16} fill={P.skinLight} opacity={0.5} filter={`url(#${id}-blur6)`} />
            <ellipse cx={-56} cy={34} rx={20} ry={11} fill="#E08870" opacity={0.18} filter={`url(#${id}-blur6)`} />
            <ellipse cx={56} cy={34} rx={20} ry={11} fill="#E08870" opacity={0.18} filter={`url(#${id}-blur6)`} />
            {/* hair shadow along the hairline */}
            <path d="M-93 -96 C-70 -122 -40 -128 0 -129 C40 -128 70 -122 93 -96 L93 -86 C70 -110 40 -116 0 -117 C-40 -116 -70 -110 -93 -86 Z" fill={P.skinDeep} opacity={0.4} filter={`url(#${id}-blur3)`} />
            {/* stubble */}
            <g mask={`url(#${id}-beard)`}>
              <path d={BEARD} fill={look.stubble} opacity={0.24} />
              <rect x={-140} y={-60} width={280} height={220} filter={`url(#${id}-stub)`} opacity={0.3} />
            </g>
          </g>

          {/* eyes and brows */}
          {eye(L.eyes.left[0]!, L.eyes.left[1]!, -1)}
          {eye(L.eyes.right[0]!, L.eyes.right[1]!, 1)}
          <g filter={`url(#${id}-blur1)`}>
            <path d={browPath(-1, lift)} fill={look.brows} />
            <path d={browPath(1, lift)} fill={look.brows} />
          </g>

          {/* nose: long bridge, round bulb, wide wings */}
          <path d="M-10 -22 C-14 -2 -18 12 -24 24" stroke={P.skinShade} strokeWidth={7} fill="none" opacity={0.5} filter={`url(#${id}-blur3)`} />
          <path d="M2 -22 L3 14" stroke={P.skinLight} strokeWidth={8} fill="none" opacity={0.65} filter={`url(#${id}-blur3)`} />
          <ellipse cx={0} cy={50} rx={30} ry={7} fill={P.skinDeep} opacity={0.5} filter={`url(#${id}-blur3)`} />
          {[-1, 1].map((s) => (
            <ellipse key={s} cx={27 * s} cy={34} rx={12} ry={11} fill={P.skin} />
          ))}
          <ellipse cx={0} cy={26} rx={23} ry={19} fill={P.skin} />
          <ellipse cx={-2} cy={20} rx={12} ry={9} fill={P.skinLight} opacity={0.75} filter={`url(#${id}-blur3)`} />
          <path d="M-35 30 C-40 44 -26 46 -16 42 Q0 49 16 42 C26 46 40 44 35 30" stroke={P.skinDeep} strokeWidth={2.6} fill="none" opacity={0.6} strokeLinecap="round" />
          {[-1, 1].map((s) => (
            <path key={s} d={`M${7 * s} 40 Q${15 * s} 36 ${22 * s} 41`} stroke="#5A2C20" strokeWidth={3.4} fill="none" opacity={0.75} strokeLinecap="round" />
          ))}

          {/* mouth: a line with a rosy lower lip; opens on louder syllables */}
          <ellipse cx={0} cy={my + 21 + drop * 0.8} rx={15} ry={6} fill={look.stubble} opacity={0.3} filter={`url(#${id}-blur3)`} />
          <path
            d={`M${f(-mw * 0.74)} ${my + 1 + drop} C${f(-mw * 0.5)} ${my + 17 + drop} ${f(mw * 0.5)} ${my + 17 + drop} ${f(mw * 0.74)} ${my + 1 + drop} Q0 ${my + 3 + drop} ${f(-mw * 0.74)} ${my + 1 + drop} Z`}
            fill={P.lowerLip}
          />
          <ellipse cx={0} cy={my + 9 + drop} rx={12} ry={3} fill="#fff" opacity={0.28} />
          {open > 0.06 ? (
            <g>
              <path d={`M${f(-mw)} ${my - 2} Q0 ${my - 3} ${f(mw)} ${my - 2} Q${f(mw * 0.6)} ${my + 2 + drop} 0 ${my + 3 + drop} Q${f(-mw * 0.6)} ${my + 2 + drop} ${f(-mw)} ${my - 2} Z`} fill="#3A1513" />
              <path d={`M${f(-mw * 0.55)} ${my - 1} L${f(mw * 0.55)} ${my - 1} L${f(mw * 0.5)} ${my + 2 + open * 4} L${f(-mw * 0.5)} ${my + 2 + open * 4} Z`} fill="#F3EDE6" opacity={0.92} />
              <ellipse cx={0} cy={my + drop} rx={mw * 0.4} ry={Math.max(1, drop * 0.25)} fill="#9A4A48" opacity={0.8} />
            </g>
          ) : null}
          <path d={`M${f(-mw)} ${my - 3} C${f(-mw * 0.6)} ${my - 9} ${f(-mw * 0.2)} ${my - 9} 0 ${my - 6} C${f(mw * 0.2)} ${my - 9} ${f(mw * 0.6)} ${my - 9} ${f(mw)} ${my - 3} Q0 ${my - 1} ${f(-mw)} ${my - 3} Z`} fill={P.upperLip} opacity={0.85} />
          <path
            d={`M${f(-mw - 1)} ${my - 4} C${f(-mw * 0.5)} ${my + 1 + drop * 0.1} ${f(mw * 0.5)} ${my + 1 + drop * 0.1} ${f(mw + 1)} ${my - 4}`}
            stroke={P.lipLine}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            opacity={open > 0.06 ? 0.5 : 1}
          />
          {/* smile corners */}
          {[-1, 1].map((s) => (
            <path key={s} d={`M${f((mw + 1) * s)} ${my - 4} q${3 * s} -2 ${5 * s} -5`} stroke={P.skinDeep} strokeWidth={2} fill="none" opacity={0.5} strokeLinecap="round" />
          ))}

          {/* hair */}
          <path d={HAIR} fill={`url(#${id}-hair)`} />
          <path d={WISPS} fill={P.hair} />
          <clipPath id={`${id}-hairclip`}>
            <path d={HAIR} />
          </clipPath>
          {STRANDS.map((s, i) => (
            <path clipPath={`url(#${id}-hairclip)`} key={i} d={s.d} stroke={s.light ? P.hairLight : P.hairDark} strokeWidth={s.w} fill="none" strokeLinecap="round" opacity={s.light ? 0.55 : 0.45} />
          ))}
          <path d="M-60 -210 C-20 -228 40 -226 84 -206" stroke={P.hairLight} strokeWidth={10} fill="none" opacity={0.25} filter={`url(#${id}-blur3)`} />
        </g>
      </g>
    </g>
  );
};
