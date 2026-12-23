/**
 * Pip: the curious owl who asks the questions. Pure SVG around the body centre (0,0); feet at y≈160.
 */
import React from "react";

export interface OwlPose {
  /** 0 closed .. 1 open beak */
  beak: number;
  /** 0 .. 1 eyelids */
  blink: number;
  /** body tilt in degrees */
  tilt: number;
  /** -1 .. 1 gaze */
  gaze: number;
  /** 0 .. 1 wing lift (questions, surprise) */
  wing: number;
  /** vertical hop offset in px */
  hop: number;
}

export const owlRest: OwlPose = { beak: 0, blink: 0, tilt: 0, gaze: 0.4, wing: 0, hop: 0 };

export const OWL = {
  body: "#8C93C9",
  bodyDark: "#6F76AE",
  belly: "#E9E3F2",
  disc: "#F4F0F8",
  feather: "#B9B5D8",
  beak: "#F2A541",
  beakDark: "#D9852A",
  iris: "#F0B43C",
};

export const Owl: React.FC<{ pose?: OwlPose; id?: string; scarf?: string; bow?: string }> = ({ pose = owlRest, id = "owl", scarf, bow = "#F0628E" }) => {
  const { beak, blink, tilt, gaze, wing, hop } = pose;
  const lid = Math.min(1, Math.max(0, blink));
  const gx = gaze * 7;
  return (
    <g transform={`translate(0 ${-hop}) rotate(${tilt} 0 150)`}>
      <defs>
        <radialGradient id={`${id}-body`} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#A3A9DA" />
          <stop offset="0.65" stopColor={OWL.body} />
          <stop offset="1" stopColor={OWL.bodyDark} />
        </radialGradient>
        {[-46, 46].map((x) => (
          <clipPath key={x} id={`${id}-eye${x}`}>
            <circle cx={x} cy={-84} r={41} />
          </clipPath>
        ))}
        <radialGradient id={`${id}-iris`} cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#FFD36B" />
          <stop offset="1" stopColor="#E09A28" />
        </radialGradient>
      </defs>
      {/* shadow */}
      <ellipse cx={0} cy={164} rx={110} ry={14} fill="#000" opacity={0.18} />
      {/* feet */}
      {[-40, 40].map((x) => (
        <g key={x} fill={OWL.beak}>
          <ellipse cx={x - 14} cy={152} rx={11} ry={14} />
          <ellipse cx={x} cy={156} rx={11} ry={14} />
          <ellipse cx={x + 14} cy={152} rx={11} ry={14} />
        </g>
      ))}
      {/* ear tufts */}
      <path d="M-92 -110 L-112 -190 L-40 -140 Z" fill={OWL.bodyDark} />
      <path d="M92 -110 L112 -190 L40 -140 Z" fill={OWL.bodyDark} />
      {/* body */}
      <path d="M0 -170 C96 -170 140 -90 140 10 C140 110 86 162 0 162 C-86 162 -140 110 -140 10 C-140 -90 -96 -170 0 -170 Z" fill={`url(#${id}-body)`} />
      {/* belly with feather scallops */}
      <path d="M0 -10 C64 -10 92 40 88 96 C84 138 46 156 0 156 C-46 156 -84 138 -88 96 C-92 40 -64 -10 0 -10 Z" fill={OWL.belly} />
      {[
        [-40, 30], [0, 24], [40, 30], [-58, 70], [-20, 64], [20, 64], [58, 70], [-40, 104], [0, 100], [40, 104], [-18, 136], [18, 136],
      ].map(([x, y], i) => (
        <path key={i} d={`M${x! - 14} ${y} Q${x} ${y! + 14} ${x! + 14} ${y}`} stroke={OWL.feather} strokeWidth={5} fill="none" strokeLinecap="round" />
      ))}
      {/* wings */}
      <g transform={`rotate(${-wing * 55} -120 -10)`}>
        <path d="M-120 -30 C-170 10 -170 100 -116 136 C-104 90 -96 30 -104 -20 Z" fill={OWL.bodyDark} />
        <path d="M-150 40 Q-136 50 -122 44 M-150 76 Q-134 86 -118 80" stroke="#5E6599" strokeWidth={5} fill="none" strokeLinecap="round" />
      </g>
      <path d="M120 -30 C170 10 170 100 116 136 C104 90 96 30 104 -20 Z" fill={OWL.bodyDark} />
      {/* optional scarf */}
      {scarf ? (
        <>
          <path d="M-96 -12 C-50 20 50 20 96 -12 L100 16 C50 50 -50 50 -100 16 Z" fill={scarf} />
          <path d="M50 26 L64 96 L90 90 L78 22 Z" fill={scarf} />
        </>
      ) : null}
      {/* face disc */}
      <circle cx={-46} cy={-84} r={58} fill={OWL.disc} />
      <circle cx={46} cy={-84} r={58} fill={OWL.disc} />
      {/* eyes */}
      {[-46, 46].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-84} r={40} fill="#fff" />
          <circle cx={x + gx} cy={-82} r={29} fill={`url(#${id}-iris)`} />
          <circle cx={x + gx} cy={-82} r={17} fill="#1E1A2E" />
          <circle cx={x + gx + 8} cy={-92} r={7} fill="#fff" />
          <circle cx={x + gx - 6} cy={-74} r={3} fill="#fff" opacity={0.8} />
          {/* lid */}
          <path
            d={`M${x - 44} -130 L${x + 44} -130 L${x + 44} ${-126 + lid * 84} L${x - 44} ${-126 + lid * 84} Z`}
            fill={OWL.body}
            opacity={lid > 0.02 ? 1 : 0}
            clipPath={`url(#${id}-eye${x})`}
          />
          {lid > 0.85 ? <path d={`M${x - 32} -82 Q${x} -66 ${x + 32} -82`} stroke="#4F5588" strokeWidth={5} fill="none" strokeLinecap="round" /> : null}
        </g>
      ))}
      {/* brows (expressive) */}
      <path d="M-86 -150 Q-50 -168 -14 -142" stroke={OWL.bodyDark} strokeWidth={10} fill="none" strokeLinecap="round" />
      <path d="M86 -150 Q50 -168 14 -142" stroke={OWL.bodyDark} strokeWidth={10} fill="none" strokeLinecap="round" />
      {/* beak */}
      <path d={`M-18 -42 Q0 -50 18 -42 L0 ${-16 - beak * 4} Z`} fill={OWL.beak} />
      <path d={`M-12 ${-30 + beak * 6} Q0 ${-30 + beak * 20} 12 ${-30 + beak * 6} L0 ${-8 + beak * 16} Z`} fill={OWL.beakDark} opacity={beak > 0.05 ? 1 : 0} />
      {/* bow on the right tuft */}
      {bow ? (
        <g transform="translate(70 -150) rotate(18)">
          <path d="M0 0 L-38 -24 Q-46 0 -38 24 Z" fill={bow} />
          <path d="M0 0 L38 -24 Q46 0 38 24 Z" fill={bow} />
          <path d="M-30 -14 L-12 -4 M30 -14 L12 -4" stroke="rgba(255,255,255,0.45)" strokeWidth={4} strokeLinecap="round" />
          <circle r={11} fill="#D94A76" />
        </g>
      ) : null}
      {/* cheeks */}
      <ellipse cx={-88} cy={-40} rx={16} ry={9} fill="#F29AB0" opacity={0.5} />
      <ellipse cx={88} cy={-40} rx={16} ry={9} fill="#F29AB0" opacity={0.5} />
    </g>
  );
};
