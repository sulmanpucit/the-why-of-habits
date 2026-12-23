/**
 * Environment templates for the SVG skit. Each env draws a back layer (behind the characters) and a
 * front layer (the surface that hides their lower bodies), on a 1080x1920 canvas.
 * Characters: Nora's head centre and Pip's body centre are placed by `stage` in each env.
 */
import React from "react";

export interface EnvDef {
  id: string;
  name: string;
  back: React.FC<{ t: number }>;
  front: React.FC<{ t: number }>;
  /** where the characters sit */
  stage: { nora: { x: number; y: number; s: number }; pip: { x: number; y: number; s: number } };
  /** canvas y where Nora's forearms rest */
  tableY: number;
  /** caption plate tint */
  plate: string;
}

const Mug: React.FC<{ x: number; y: number; c: string; steam?: number }> = ({ x, y, c, steam = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-34 -70 L34 -70 L30 0 Q0 10 -30 0 Z" fill={c} />
    <ellipse cx={0} cy={-70} rx={34} ry={9} fill="#5A3A28" />
    <path d="M32 -56 C62 -56 62 -16 30 -18" stroke={c} strokeWidth={10} fill="none" />
    {[0, 1].map((i) => (
      <path
        key={i}
        d={`M${-10 + i * 18} -84 C${-24 + i * 18} ${-110 - steam * 6} ${4 + i * 18} ${-126} ${-10 + i * 18} ${-150}`}
        stroke="#fff"
        strokeWidth={6}
        fill="none"
        strokeLinecap="round"
        opacity={0.35}
        transform={`translate(${Math.sin(steam + i) * 4} 0)`}
      />
    ))}
  </g>
);

const Plant: React.FC<{ x: number; y: number; s?: number; pot?: string }> = ({ x, y, s = 1, pot = "#C66B4A" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[-50, -20, 10, 40, -5].map((a, i) => (
      <ellipse key={i} cx={Math.sin((a * Math.PI) / 180) * 50} cy={-60 - (i % 2) * 16} rx={16} ry={44} fill={i % 2 ? "#5E8C5A" : "#6FA06A"} transform={`rotate(${a} ${Math.sin((a * Math.PI) / 180) * 50} -60)`} />
    ))}
    <path d="M-34 -20 L34 -20 L26 30 L-26 30 Z" fill={pot} />
    <rect x={-38} y={-28} width={76} height={12} rx={4} fill={pot} />
  </g>
);

// ------------------------------------------------------------------ 1. kitchen at dusk
const KitchenBack: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <defs>
      <linearGradient id="k-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E9CFAE" />
        <stop offset="1" stopColor="#DDB98F" />
      </linearGradient>
      <linearGradient id="k-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3D4C80" />
        <stop offset="0.55" stopColor="#9A7FA6" />
        <stop offset="1" stopColor="#F2A881" />
      </linearGradient>
      <radialGradient id="k-lamp" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFE2A8" stopOpacity="0.75" />
        <stop offset="1" stopColor="#FFE2A8" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#k-wall)" />
    {/* wainscot */}
    <rect y={1180} width={1080} height={200} fill="#CFA77C" />
    {/* window */}
    <rect x={110} y={300} width={500} height={640} rx={18} fill="#8A5A3A" />
    <rect x={132} y={322} width={456} height={596} rx={8} fill="url(#k-sky)" />
    <circle cx={480} cy={420} r={34} fill="#FFF3D6" opacity={0.95} />
    {[[200, 380], [260, 470], [540, 520], [330, 360], [420, 500]].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={3 + (i % 2)} fill="#fff" opacity={0.5 + 0.4 * Math.abs(Math.sin(t * 1.3 + i))} />
    ))}
    <path d="M132 820 Q240 740 360 800 T588 770 L588 918 L132 918 Z" fill="#5E5A86" />
    <path d="M132 870 Q260 820 380 860 T588 850 L588 918 L132 918 Z" fill="#4A4870" />
    <rect x={354} y={322} width={12} height={596} fill="#8A5A3A" />
    <rect x={132} y={612} width={456} height={12} fill="#8A5A3A" />
    <rect x={90} y={930} width={540} height={26} rx={8} fill="#7A4E32" />
    <Plant x={200} y={900} s={0.8} />
    {/* curtains */}
    <path d="M70 270 Q120 600 80 980 L140 980 Q170 600 150 270 Z" fill="#C8604E" />
    <path d="M650 270 Q600 600 640 980 L580 980 Q550 600 570 270 Z" fill="#C8604E" />
    <rect x={60} y={258} width={600} height={18} rx={9} fill="#6A4430" />
    {/* shelf */}
    <rect x={720} y={560} width={300} height={18} rx={6} fill="#8A5A3A" />
    <Plant x={780} y={540} s={0.6} pot="#4F7A8A" />
    {[0, 1, 2].map((i) => (
      <rect key={i} x={840 + i * 44} y={470} width={34} height={90} rx={6} fill={["#E3B04B", "#6E8FA8", "#C8604E"][i]} />
    ))}
    <rect x={720} y={800} width={300} height={18} rx={6} fill="#8A5A3A" />
    {[0, 1, 2, 3].map((i) => (
      <ellipse key={i} cx={760 + i * 70} cy={770} rx={28} ry={30} fill={["#F2E6D2", "#D8C2A0", "#F2E6D2", "#BFD3C4"][i]} />
    ))}
    {/* pendant lamp */}
    <line x1={760} y1={0} x2={760} y2={210} stroke="#3A2A22" strokeWidth={4} />
    <circle cx={760} cy={280} r={260} fill="url(#k-lamp)" opacity={0.85 + 0.1 * Math.sin(t * 2)} />
    <path d="M690 270 Q760 180 830 270 Z" fill="#2F4E5A" />
    <ellipse cx={760} cy={272} rx={30} ry={10} fill="#FFE9B8" />
  </g>
);

const KitchenFront: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <defs>
      <linearGradient id="k-table" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#B98053" />
        <stop offset="1" stopColor="#C68D5D" />
      </linearGradient>
    </defs>
    {/* table surface in perspective, then the front edge */}
    <path d="M-20 1380 L1100 1380 L1100 1720 L-20 1720 Z" fill="url(#k-table)" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <path key={i} d={`M-20 ${1420 + i * 52} q300 ${i % 2 ? 10 : -8} 560 0 t560 0`} stroke="#A9714A" strokeWidth={3} fill="none" opacity={0.45} />
    ))}
    <rect x={-20} y={1720} width={1120} height={46} fill="#8A5634" />
    <rect x={-20} y={1766} width={1120} height={154} fill="#5E3820" />
    <Mug x={980} y={1520} c="#E8DCC8" steam={t * 1.5} />
    {/* fruit bowl */}
    <g transform="translate(560 1690) scale(0.9)">
      <circle cx={-40} cy={-40} r={34} fill="#E8833A" />
      <circle cx={20} cy={-46} r={36} fill="#D9503F" />
      <circle cx={60} cy={-26} r={28} fill="#E9C24A" />
      <path d="M-100 -30 Q0 80 100 -30 Z" fill="#6E8FA8" />
      <ellipse cx={0} cy={-30} rx={100} ry={16} fill="#5E7E96" />
    </g>
    {/* book stack for Pip */}
    <g transform="translate(250 1560)">
      <rect x={-150} y={-30} width={300} height={44} rx={6} fill="#2F4E7A" />
      <rect x={-140} y={-70} width={280} height={42} rx={6} fill="#C8604E" />
      <rect x={-150} y={-24} width={300} height={8} fill="#F2E6D2" opacity={0.7} />
      <rect x={-140} y={-64} width={280} height={8} fill="#F2E6D2" opacity={0.7} />
    </g>
  </g>
);

export const ENVS: EnvDef[] = [
  {
    id: "kitchen",
    name: "Kitchen at dusk",
    back: KitchenBack,
    front: KitchenFront,
    stage: { nora: { x: 720, y: 930, s: 1.3 }, pip: { x: 250, y: 1310, s: 1.1 } },
    tableY: 1440,
    plate: "rgba(60,36,24,0.55)",
  },
];
