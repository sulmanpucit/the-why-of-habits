/**
 * Nora: the explainer, late 30s, glasses. Pure SVG, drawn around the head centre (0,0).
 * Torso runs down to y≈560; environments hide everything below with a foreground surface.
 * All motion inputs are plain numbers so a reel can drive them per frame.
 */
import React from "react";
import type { Look } from "./looks";

export interface WomanPose {
  /** 0 closed .. 1 wide open */
  mouth: number;
  /** 0 open eyes .. 1 fully closed */
  blink: number;
  /** head tilt in degrees */
  tilt: number;
  /** -1 .. 1 horizontal gaze */
  gaze: number;
  /** 0 .. 1 eyebrow raise */
  brow: number;
  /** 0 .. 1 right-hand gesture lift */
  gesture: number;
}

export const restPose: WomanPose = { mouth: 0, blink: 0, tilt: 0, gaze: -0.4, brow: 0, gesture: 0 };

export const SKIN = "#E9B48F";
export const SKIN_SHADE = "#D49773";
export const SKIN_LIGHT = "#F4C8A5";
export const LINE = "#4A2E25";

const HairBack: React.FC<{ look: Look }> = ({ look }) => {
  const c = look.hair;
  switch (look.hairStyle) {
    case "bob":
      return <path d="M-116 -10 C-124 -118 -60 -156 2 -156 C72 -156 126 -112 118 -8 C116 46 124 96 110 128 C70 142 -70 142 -110 128 C-124 96 -114 46 -116 -10 Z" fill={c} />;
    case "long":
      return <path d="M-118 -10 C-126 -120 -60 -158 2 -158 C74 -158 128 -114 120 -6 C124 90 146 230 128 300 C80 318 -80 318 -128 300 C-146 230 -122 90 -118 -10 Z" fill={c} />;
    case "bun":
      return (
        <>
          <circle cx={6} cy={-158} r={58} fill={c} />
          <path d="M-104 -4 C-112 -112 -54 -146 2 -146 C64 -146 112 -108 106 -2 C104 30 100 50 92 64 L-92 64 C-100 50 -104 30 -104 -4 Z" fill={c} />
        </>
      );
    case "ponytail":
      return (
        <>
          <path d="M70 -110 C150 -100 170 40 140 200 C130 250 100 260 96 230 C120 120 120 0 60 -80 Z" fill={c} />
          <path d="M-104 -4 C-112 -112 -54 -146 2 -146 C64 -146 112 -108 106 -2 C104 30 100 50 92 64 L-92 64 C-100 50 -104 30 -104 -4 Z" fill={c} />
        </>
      );
    case "curly":
      return (
        <g fill={c}>
          {[
            [-110, -40, 52], [-96, -104, 54], [-44, -146, 56], [24, -150, 56], [84, -118, 54], [116, -52, 52],
            [122, 20, 48], [-120, 24, 48], [-112, 84, 42], [116, 86, 42], [0, -120, 70],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case "pixie":
      return <path d="M-104 -6 C-112 -116 -56 -150 2 -150 C66 -150 114 -110 106 -6 C104 20 98 36 92 44 L-92 44 C-100 34 -104 20 -104 -6 Z" fill={c} />;
    case "braid":
      return (
        <>
          <path d="M-104 -4 C-112 -112 -54 -146 2 -146 C64 -146 112 -108 106 -2 C104 30 100 50 92 64 L-92 64 C-100 50 -104 30 -104 -4 Z" fill={c} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse key={i} cx={-78 + (i % 2 ? 8 : -4)} cy={90 + i * 46} rx={30 - i * 2} ry={28} fill={c} stroke="rgba(0,0,0,0.12)" strokeWidth={3} />
          ))}
        </>
      );
    case "wavy":
      return <path d="M-120 -10 C-128 -120 -60 -158 2 -158 C74 -158 128 -114 122 -10 C130 40 150 110 132 170 C120 200 140 220 112 236 C70 250 -70 250 -112 236 C-140 220 -120 200 -132 170 C-150 110 -128 40 -120 -10 Z" fill={c} />;
    default:
      return null;
  }
};

const HairFront: React.FC<{ look: Look }> = ({ look }) => {
  const c = look.hair;
  const shine = <path d="M-40 -128 C-10 -140 30 -140 56 -126" stroke="rgba(255,255,255,0.22)" strokeWidth={8} fill="none" strokeLinecap="round" />;
  switch (look.hairStyle) {
    case "bob":
    case "wavy":
    case "long":
      return (
        <>
          <path d="M-98 -30 C-96 -118 -10 -150 62 -126 C96 -112 112 -80 108 -40 C96 -70 60 -92 10 -86 C-30 -82 -62 -60 -98 -30 Z" fill={c} />
          <path d="M-100 -40 C-112 10 -108 70 -92 110 C-100 60 -96 20 -84 -10 Z" fill={c} />
          <path d="M104 -40 C114 10 110 70 96 110 C102 60 100 20 88 -10 Z" fill={c} />
          <path d="M-90 -40 C-60 -70 -20 -84 20 -86 C-20 -78 -56 -60 -86 -28 Z" fill="rgba(0,0,0,0.12)" />
          <path d="M-30 -146 C-20 -120 -4 -104 24 -92" stroke="rgba(0,0,0,0.16)" strokeWidth={5} fill="none" strokeLinecap="round" />
          {shine}
        </>
      );
    case "bun":
    case "ponytail":
    case "braid":
      return (
        <>
          <path d="M-96 -24 C-98 -112 -20 -146 50 -130 C90 -120 108 -84 104 -36 C90 -84 40 -104 -10 -96 C-50 -88 -80 -60 -96 -24 Z" fill={c} />
          {shine}
        </>
      );
    case "pixie":
      return (
        <>
          <path d="M-98 -20 C-104 -110 -30 -150 40 -136 C86 -126 110 -90 104 -40 C80 -80 40 -86 0 -64 C-30 -50 -60 -54 -98 -20 Z" fill={c} />
          {shine}
        </>
      );
    case "curly":
      return (
        <g fill={c}>
          {[[-70, -100, 34], [-24, -116, 36], [24, -114, 36], [68, -96, 34]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    default:
      return null;
  }
};

const Glasses: React.FC<{ look: Look }> = ({ look }) => {
  const s = { stroke: look.frames, strokeWidth: 6, fill: "rgba(255,255,255,0.12)" } as const;
  const lens = (x: number) =>
    look.glasses === "round" ? (
      <circle cx={x} cy={-6} r={31} {...s} />
    ) : look.glasses === "cateye" ? (
      <path d={`M${x - 34} -20 Q${x} -34 ${x + 34} -26 Q${x + 30} 18 ${x} 20 Q${x - 32} 18 ${x - 34} -20 Z`} {...s} />
    ) : (
      <rect x={x - 34} y={-30} width={68} height={48} rx={14} {...s} />
    );
  return (
    <g>
      {lens(-38)}
      {lens(38)}
      <path d="M-6 -10 Q0 -16 6 -10" stroke={look.frames} strokeWidth={5} fill="none" />
      <path d="M-72 -14 L-92 -8 M72 -14 L92 -8" stroke={look.frames} strokeWidth={5} />
      <path d={`M-58 -26 L-46 -32`} stroke="rgba(255,255,255,0.55)" strokeWidth={4} strokeLinecap="round" />
      <path d={`M18 -26 L30 -32`} stroke="rgba(255,255,255,0.55)" strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};

export const Top: React.FC<{ look: Look }> = ({ look }) => {
  const shoulders = "M-200 300 C-196 210 -120 168 -44 160 L44 160 C120 168 196 210 200 300 L214 620 L-214 620 Z";
  const t = look.top;
  return (
    <g>
      <path d={shoulders} fill={t.main} />
      {t.style === "cardigan" || t.style === "blazer" ? (
        <>
          <path d="M-44 160 L0 300 L44 160 Z" fill={t.inner} />
          <path d="M-44 160 L-6 320 L-14 620 L-40 620 Z" fill={t.accent} opacity={0.9} />
          <path d="M44 160 L6 320 L14 620 L40 620 Z" fill={t.accent} opacity={0.9} />
          {t.style === "cardigan" ? [360, 430, 500].map((y) => <circle key={y} cx={-24} cy={y} r={6} fill={t.inner} />) : null}
        </>
      ) : null}
      {t.style === "turtleneck" ? <rect x={-50} y={120} width={100} height={70} rx={24} fill={t.main} stroke="rgba(0,0,0,0.08)" strokeWidth={4} /> : null}
      {t.style === "stripes"
        ? [230, 290, 350, 410, 470, 530, 590].map((y) => <rect key={y} x={-214} y={y} width={428} height={22} fill={t.accent} opacity={0.85} />)
        : null}
      {t.style === "shirt" ? (
        <>
          <path d="M-44 160 L-10 230 L-60 220 Z M44 160 L10 230 L60 220 Z" fill={t.accent} />
          <path d="M0 230 L0 620" stroke={t.accent} strokeWidth={4} />
          {[290, 360, 430, 500].map((y) => <circle key={y} cx={0} cy={y} r={5} fill={t.accent} />)}
        </>
      ) : null}
      {t.style === "hoodie" ? (
        <>
          <path d="M-90 170 C-60 250 60 250 90 170 C60 200 -60 200 -90 170 Z" fill={t.accent} />
          <path d="M-24 236 L-30 330 M24 236 L30 330" stroke={t.inner} strokeWidth={6} strokeLinecap="round" />
        </>
      ) : null}
      {t.style === "scarf" ? (
        <>
          <path d="M-70 150 C-40 200 40 200 70 150 C80 180 70 220 40 230 C10 240 -30 240 -50 230 C-80 216 -84 180 -70 150 Z" fill={t.accent} />
          <path d="M20 220 L50 360 L84 350 L56 214 Z" fill={t.accent} />
        </>
      ) : null}
      {t.style === "sweater" ? <path d="M-50 160 C-30 196 30 196 50 160" stroke={t.accent} strokeWidth={14} fill="none" /> : null}
      {/* soft side shading */}
      <path d={shoulders} fill="url(#topShade)" />
    </g>
  );
};

export const Woman: React.FC<{ look: Look; pose?: WomanPose; id?: string }> = ({ look, pose = restPose, id = "w" }) => {
  const { mouth, blink, tilt, gaze, brow, gesture } = pose;
  const eyeY = -6;
  const lid = Math.min(1, Math.max(0, blink));
  const open = Math.min(1, Math.max(0, mouth));
  const gx = gaze * 5;
  const by = -44 - brow * 10;
  return (
    <g>
      <defs>
        <linearGradient id="topShade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.16" />
          <stop offset="0.35" stopColor="#000" stopOpacity="0" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor={SKIN_LIGHT} />
          <stop offset="0.7" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </radialGradient>
      </defs>
      <g transform={`rotate(${tilt * 0.4} 0 300)`}>
        <Top look={look} />
        {/* neck */}
        <path d="M-32 70 L-34 166 C-20 186 20 186 34 166 L32 70 Z" fill={SKIN_SHADE} />
        {/* raised hand for gestures */}
        {gesture > 0.02 ? (
          <g transform={`translate(150 ${560 - gesture * 170}) rotate(${-20 + gesture * 10})`}>
            <rect x={-46} y={0} width={92} height={260} rx={44} fill={look.top.main} />
            <ellipse cx={0} cy={-6} rx={38} ry={44} fill={SKIN} />
            <path d="M-24 -40 L-22 -70 M-6 -46 L-4 -80 M12 -44 L14 -76 M28 -34 L34 -58" stroke={SKIN} strokeWidth={16} strokeLinecap="round" />
          </g>
        ) : null}
        <g transform={`rotate(${tilt} 0 80)`}>
          <HairBack look={look} />
          {/* ears */}
          <ellipse cx={-92} cy={4} rx={16} ry={24} fill={SKIN_SHADE} />
          <ellipse cx={92} cy={4} rx={16} ry={24} fill={SKIN_SHADE} />
          {look.earrings ? (
            <>
              <circle cx={-94} cy={36} r={9} fill="none" stroke="#E2B451" strokeWidth={4} />
              <circle cx={94} cy={36} r={9} fill="none" stroke="#E2B451" strokeWidth={4} />
            </>
          ) : null}
          {/* face */}
          <path d="M-90 -10 C-92 -94 -50 -126 0 -126 C50 -126 92 -94 90 -10 C88 52 50 104 0 108 C-50 104 -88 52 -90 -10 Z" fill={`url(#${id}-face)`} />
          {/* cheeks */}
          <ellipse cx={-52} cy={34} rx={22} ry={13} fill="#E58C7A" opacity={0.35} />
          <ellipse cx={52} cy={34} rx={22} ry={13} fill="#E58C7A" opacity={0.35} />
          {/* brows */}
          <path d={`M-62 ${by + 2} Q-40 ${by - 8} -16 ${by}`} stroke={look.brows} strokeWidth={7} fill="none" strokeLinecap="round" />
          <path d={`M16 ${by} Q40 ${by - 8} 62 ${by + 2}`} stroke={look.brows} strokeWidth={7} fill="none" strokeLinecap="round" />
          {/* eyes */}
          {[-38, 38].map((x) => (
            <g key={x}>
              <ellipse cx={x + gx} cy={eyeY} rx={9.5} ry={12 * (1 - lid) + 0.01} fill={LINE} />
              {lid < 0.5 ? <circle cx={x + gx + 3} cy={eyeY - 4} r={3} fill="#fff" /> : null}
              {lid > 0.6 ? <path d={`M${x - 12} ${eyeY + 2} Q${x} ${eyeY + 9} ${x + 12} ${eyeY + 2}`} stroke={LINE} strokeWidth={4} fill="none" strokeLinecap="round" /> : null}
              {/* fine smile lines: late thirties */}
              <path d={`M${x + (x < 0 ? -20 : 20)} ${eyeY + 16} q${x < 0 ? -6 : 6} 4 ${x < 0 ? -10 : 10} 2`} stroke={SKIN_SHADE} strokeWidth={3} fill="none" strokeLinecap="round" />
            </g>
          ))}
          {/* nose */}
          <path d="M-2 14 Q10 34 -6 40" stroke={SKIN_SHADE} strokeWidth={5} fill="none" strokeLinecap="round" />
          {/* mouth */}
          {open < 0.08 ? (
            <path d="M-22 64 Q0 76 22 64" stroke="#9A4A45" strokeWidth={6} fill="none" strokeLinecap="round" />
          ) : (
            <g>
              <path d={`M-24 60 Q0 ${56 - open * 2} 24 60 Q0 ${64 + open * 40} -24 60 Z`} fill="#6E2C2E" />
              <path d={`M-12 ${62 + open * 22} Q0 ${58 + open * 30} 12 ${62 + open * 22} Q0 ${64 + open * 34} -12 ${62 + open * 22} Z`} fill="#D9707A" opacity={open > 0.3 ? 1 : 0} />
              <path d={`M-16 61 L16 61 L14 ${61 + open * 7} L-14 ${61 + open * 7} Z`} fill="#fff" opacity={0.9} />
            </g>
          )}
          {/* nasolabial hint */}
          <path d="M-34 44 Q-40 58 -32 70 M34 44 Q40 58 32 70" stroke={SKIN_SHADE} strokeWidth={3} fill="none" opacity={0.6} strokeLinecap="round" />
          <Glasses look={look} />
          <HairFront look={look} />
        </g>
      </g>
    </g>
  );
};

/** Forearms resting on the table surface (drawn above the env's front layer). `y` = table line in local px. */
export const WomanArms: React.FC<{ look: Look; y: number; gesture?: number }> = ({ look, y, gesture = 0 }) => {
  const arm = (side: 1 | -1) => (
    <g key={side}>
      <line x1={side * 190} y1={y - 40} x2={side * 78} y2={y + 34} stroke={look.top.main} strokeWidth={84} strokeLinecap="round" />
      <line x1={side * 190} y1={y - 40} x2={side * 78} y2={y + 34} stroke="rgba(0,0,0,0.10)" strokeWidth={84} strokeLinecap="round" strokeDasharray="0 1" />
      <line x1={side * 96} y1={y + 22} x2={side * 74} y2={y + 36} stroke={look.top.accent} strokeWidth={86} strokeLinecap="round" />
      <ellipse cx={side * 40} cy={y + 52} rx={40} ry={27} fill={side < 0 ? SKIN : SKIN_LIGHT} transform={`rotate(${side * -18} ${side * 40} ${y + 52})`} />
      <path d={`M${side * 20} ${y + 36} q${side * 14} 10 ${side * 18} 26`} stroke={SKIN_SHADE} strokeWidth={4} fill="none" strokeLinecap="round" />
    </g>
  );
  return <g>{arm(-1)}{gesture < 0.02 ? arm(1) : null}</g>;
};
