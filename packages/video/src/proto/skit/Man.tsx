/**
 * The explainer: a man around forty with slightly grey hair. Pure SVG around the head centre (0,0);
 * shares the torso, arms and pose shape with the earlier Nora drawing.
 */
import React from "react";
import type { Look } from "./looks";
import { LINE, SKIN, SKIN_LIGHT, SKIN_SHADE, Top, restPose, type WomanPose } from "./Woman";

export interface ManLook extends Look {
  /** grey mixed into temples and top */
  grey: string;
  beard: "stubble" | "short" | "none";
}

export const Man: React.FC<{ look: ManLook; pose?: WomanPose; id?: string; glasses?: boolean }> = ({
  look,
  pose = restPose,
  id = "m",
  glasses = true,
}) => {
  const { mouth, blink, tilt, gaze, brow } = pose;
  const lid = Math.min(1, Math.max(0, blink));
  const open = Math.min(1, Math.max(0, mouth));
  const gx = gaze * 5;
  const by = -46 - brow * 10;
  const eyeY = -8;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-face`} cx="0.42" cy="0.36" r="0.72">
          <stop offset="0" stopColor={SKIN_LIGHT} />
          <stop offset="0.7" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </radialGradient>
        <linearGradient id={`${id}-hair`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={look.grey} />
          <stop offset="0.22" stopColor={look.hair} />
          <stop offset="0.78" stopColor={look.hair} />
          <stop offset="1" stopColor={look.grey} />
        </linearGradient>
      </defs>
      <g transform={`rotate(${tilt * 0.4} 0 300)`}>
        <Top look={look} />
        <path d="M-40 70 L-42 168 C-24 190 24 190 42 168 L40 70 Z" fill={SKIN_SHADE} />
        <g transform={`rotate(${tilt} 0 80)`}>
          {/* back hair */}
          <path d="M-100 -26 C-108 -130 -50 -170 6 -168 C70 -166 110 -126 100 -26 C98 -4 94 8 90 12 L-90 12 C-96 8 -100 -4 -100 -26 Z" fill={`url(#${id}-hair)`} />
          {/* ears */}
          <ellipse cx={-94} cy={2} rx={17} ry={26} fill={SKIN_SHADE} />
          <ellipse cx={94} cy={2} rx={17} ry={26} fill={SKIN_SHADE} />
          {/* face: a slightly squarer jaw */}
          <path d="M-92 -24 C-94 -102 -52 -128 0 -128 C52 -128 94 -102 92 -24 C92 40 76 90 42 108 C22 118 -22 118 -42 108 C-76 90 -92 40 -92 -24 Z" fill={`url(#${id}-face)`} />
          {/* stubble / short beard */}
          {look.beard !== "none" ? (
            <path
              d="M-88 8 C-82 72 -42 114 0 116 C42 114 82 72 88 8 C76 44 56 70 30 76 Q14 66 0 68 Q-14 66 -30 76 C-56 70 -76 44 -88 8 Z M-34 52 Q0 38 34 52 Q20 46 0 48 Q-20 46 -34 52 Z"
              fill={look.beard === "short" ? look.hair : "#6E625A"}
              opacity={look.beard === "short" ? 0.85 : 0.28}
            />
          ) : null}
          {look.beard === "short" ? <path d="M-88 8 C-82 72 -42 114 0 116 C42 114 82 72 88 8" stroke={look.grey} strokeWidth={4} fill="none" opacity={0.5} strokeDasharray="3 9" /> : null}
          {/* sideburns, grey at the temples */}
          <path d="M-93 -64 C-98 -30 -97 -2 -88 14 L-81 10 C-86 -12 -86 -34 -80 -60 Z" fill={look.grey} />
          <path d="M93 -64 C98 -30 97 -2 88 14 L81 10 C86 -12 86 -34 80 -60 Z" fill={look.grey} />
          {/* cheeks */}
          <ellipse cx={-54} cy={30} rx={20} ry={11} fill="#E58C7A" opacity={0.22} />
          <ellipse cx={54} cy={30} rx={20} ry={11} fill="#E58C7A" opacity={0.22} />
          {/* brows: thicker, grey-brown */}
          <path d={`M-66 ${by + 4} Q-42 ${by - 8} -16 ${by + 1}`} stroke={look.brows} strokeWidth={10} fill="none" strokeLinecap="round" />
          <path d={`M16 ${by + 1} Q42 ${by - 8} 66 ${by + 4}`} stroke={look.brows} strokeWidth={10} fill="none" strokeLinecap="round" />
          {/* forehead line */}
          <path d="M-30 -84 Q0 -90 30 -84" stroke={SKIN_SHADE} strokeWidth={3} fill="none" opacity={0.6} strokeLinecap="round" />
          {/* eyes */}
          {[-38, 38].map((x) => (
            <g key={x}>
              <ellipse cx={x + gx} cy={eyeY} rx={9} ry={11 * (1 - lid) + 0.01} fill={LINE} />
              {lid < 0.5 ? <circle cx={x + gx + 3} cy={eyeY - 4} r={3} fill="#fff" /> : null}
              {lid > 0.6 ? <path d={`M${x - 12} ${eyeY + 2} Q${x} ${eyeY + 9} ${x + 12} ${eyeY + 2}`} stroke={LINE} strokeWidth={4} fill="none" strokeLinecap="round" /> : null}
              <path d={`M${x + (x < 0 ? -22 : 22)} ${eyeY + 12} l${x < 0 ? -10 : 10} 4 M${x + (x < 0 ? -22 : 22)} ${eyeY + 4} l${x < 0 ? -11 : 11} -1`} stroke={SKIN_SHADE} strokeWidth={3} strokeLinecap="round" />
            </g>
          ))}
          {/* nose */}
          <path d="M-2 6 Q14 34 -8 42 Q-2 46 6 44" stroke={SKIN_SHADE} strokeWidth={5} fill="none" strokeLinecap="round" />
          {/* moustache shadow */}
          {look.beard !== "none" ? <path d="M-30 58 Q0 48 30 58 Q0 54 -30 58 Z" fill={look.beard === "short" ? look.hair : "#6E625A"} opacity={0.5} /> : null}
          {/* mouth */}
          {open < 0.08 ? (
            <path d="M-22 68 Q0 78 22 68" stroke="#8E4A42" strokeWidth={6} fill="none" strokeLinecap="round" />
          ) : (
            <g>
              <path d={`M-24 64 Q0 ${60 - open * 2} 24 64 Q0 ${68 + open * 38} -24 64 Z`} fill="#5E2626" />
              <path d={`M-16 65 L16 65 L14 ${65 + open * 7} L-14 ${65 + open * 7} Z`} fill="#fff" opacity={0.9} />
            </g>
          )}
          {/* glasses */}
          {glasses ? (
            <g>
              {[-38, 38].map((x) => (
                <rect key={x} x={x - 34} y={-34} width={68} height={50} rx={12} stroke={look.frames} strokeWidth={6} fill="rgba(255,255,255,0.10)" />
              ))}
              <path d="M-6 -12 Q0 -18 6 -12 M-72 -16 L-94 -10 M72 -16 L94 -10" stroke={look.frames} strokeWidth={5} fill="none" />
              <path d="M-58 -26 L-46 -30 M18 -26 L30 -30" stroke="rgba(255,255,255,0.55)" strokeWidth={4} strokeLinecap="round" />
            </g>
          ) : null}
          {/* front hair: swept-up quiff with a side part, salt-and-pepper strands */}
          <path d="M-94 -40 C-100 -110 -60 -168 4 -174 C60 -178 104 -146 104 -96 C104 -76 100 -60 96 -48 C88 -78 62 -98 26 -100 C-16 -102 -62 -84 -94 -40 Z" fill={look.hair} />
          <path d="M-46 -150 C-40 -130 -36 -116 -30 -98" stroke="rgba(0,0,0,0.18)" strokeWidth={4} fill="none" strokeLinecap="round" />
          {[
            "M-84 -70 C-70 -112 -40 -140 -4 -152",
            "M-70 -86 C-50 -118 -20 -136 16 -144",
            "M-20 -120 C10 -146 46 -152 78 -136",
            "M0 -108 C30 -128 64 -128 92 -108",
            "M-88 -54 C-80 -80 -66 -98 -50 -108",
            "M30 -158 C60 -160 84 -148 98 -126",
          ].map((d, i) => (
            <path key={i} d={d} stroke={look.grey} strokeWidth={i % 2 ? 3 : 4} fill="none" strokeLinecap="round" opacity={0.75} />
          ))}
        </g>
      </g>
    </g>
  );
};

export const MAN_LOOKS: ManLook[] = [
  { id: "cardigan", hairStyle: "pixie", hair: "#4A423D", grey: "#B9B3AC", brows: "#4A423D", glasses: "rect", frames: "#2B2420", earrings: false, beard: "stubble", top: { style: "cardigan", main: "#3E5A73", inner: "#ECE4D6", accent: "#34506A" } },
];
