import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { Bell, Brain, Check } from "lucide-react";
import { Chair, Figure, Icon, Pop, S, Table, Txt, lerp, useDraw, usePop, useRamp, useT } from "./prims";

const FLOOR = 800;

/** "Why do some people always push their chair in before they leave a table?" */
const PushIn: React.FC = () => {
  const t = useT();
  const slide = useRamp(42, 68, Easing.inOut(Easing.quad));
  const lines = useRamp(42, 56) * (1 - useRamp(70, 80));
  const cx = lerp(850, 660, slide);
  return (
    <>
      <S d={`M60 ${FLOOR} H940`} delay={0} sw={t.sw * 0.8} />
      <Table x={420} y={570} delay={4} />
      <Chair x={cx} y={650} delay={12} />
      <g opacity={lines}>
        <S d={`M${cx + 120} 560 h70`} delay={42} len={6} />
        <S d={`M${cx + 130} 620 h90`} delay={44} len={6} />
        <S d={`M${cx + 120} 680 h70`} delay={46} len={6} />
      </g>
    </>
  );
};

/** "Nobody asked them to." */
const NobodyAsked: React.FC = () => {
  const t = useT();
  return (
    <>
      <S
        d="M290 300 H710 Q750 300 750 340 V560 Q750 600 710 600 H450 L360 680 V600 H290 Q250 600 250 560 V340 Q250 300 290 300 Z"
        fill={t.fill}
        delay={0}
      />
      <Txt x={500} y={520} size={220} delay={8} color={t.id === "bold" ? t.ink : t.ink}>
        ?
      </Txt>
      <g transform="translate(0 290)">
        <S d="M500 160 m-340 0 a340 340 0 1 0 680 0 a340 340 0 1 0 -680 0" delay={20} stroke={t.accent} sw={t.sw * 1.6} />
        <S d="M260 -80 L740 400" delay={30} stroke={t.accent} sw={t.sw * 1.6} />
      </g>
    </>
  );
};

/** "Nobody is even watching." */
const NobodyWatching: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const close = interpolate(f, [24, 31], [1, 0.06], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <>
      <g transform={`translate(500 470) scale(1 ${close}) translate(-500 -470)`}>
        <S d="M180 470 Q500 180 820 470 Q500 760 180 470 Z" fill={t.fill} delay={0} />
        <Pop delay={6} cx={500} cy={470}>
          <S d="M500 470 m-110 0 a110 110 0 1 0 220 0 a110 110 0 1 0 -220 0" fill={t.id === "neon" ? t.accent : t.ink} delay={6} />
          <circle cx={540} cy={430} r={26} fill="#fff" opacity={0.85} />
        </Pop>
      </g>
      <Txt x={640} y={340} size={90} delay={34}>
        z
      </Txt>
      <Txt x={720} y={250} size={70} delay={40}>
        z
      </Txt>
      <Txt x={790} y={180} size={50} delay={46}>
        z
      </Txt>
    </>
  );
};

/** "One likely reason is habit." */
const Habit: React.FC = () => {
  const t = useT();
  const letters = "HABIT".split("");
  return (
    <>
      <Pop delay={0} cx={500} cy={260}>
        <rect x={330} y={200} width={340} height={110} rx={55} fill={t.id === "bold" ? t.ink : t.accent} />
        <Txt x={500} y={278} size={62} color="#fff">
          REASON 1
        </Txt>
      </Pop>
      {letters.map((l, i) => (
        <Txt key={i} x={180 + i * 160} y={620} size={230} delay={46 + i * 3} font="caption">
          {l}
        </Txt>
      ))}
      <S d="M150 690 Q500 740 850 680" delay={62} stroke={t.accent} sw={t.sw * 1.8} />
    </>
  );
};

/** "Habits are actions that become automatic after many repetitions in the same setting." */
const Repetitions: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const n = Math.round(interpolate(f, [10, 130], [1, 300], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) }));
  const rot = f * 4;
  return (
    <>
      <g transform={`rotate(${rot} 500 450)`}>
        <S d="M500 450 m0 -300 a300 300 0 1 1 -260 150" delay={0} sw={t.sw * 1.6} stroke={t.accent} len={18} />
        <S d="M240 600 l-20 -95 M240 600 l90 -40" delay={14} sw={t.sw * 1.6} stroke={t.accent} />
      </g>
      <Txt x={500} y={500} size={170} delay={6} font="caption">
        {String(n)}
      </Txt>
      <Txt x={500} y={600} size={60} delay={10}>
        repetitions
      </Txt>
      <Pop delay={52} cx={500} cy={860}>
        <rect x={340} y={810} width={320} height={100} rx={50} fill={t.id === "neon" ? "none" : t.fill} stroke={t.ink} strokeWidth={t.sw * 0.7} />
        <Txt x={500} y={882} size={56} color={t.id === "bold" ? t.ink : t.label}>
          AUTOMATIC
        </Txt>
      </Pop>
    </>
  );
};

/** "Standing up from a table can trigger the whole routine." */
const Dominoes: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const n = 6;
  return (
    <>
      <S d={`M60 ${FLOOR} H940`} delay={0} sw={t.sw * 0.8} />
      {Array.from({ length: n }).map((_, k) => {
        const x = 170 + k * 120;
        const fall = interpolate(f, [52 + k * 6, 60 + k * 6], [0, 72], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.in(Easing.quad),
        });
        return (
          <g key={k} transform={`rotate(${fall} ${x + 50} ${FLOOR})`}>
            <S d={`M${x} ${FLOOR} V${FLOOR - 230} H${x + 50} V${FLOOR} Z`} fill={k === n - 1 ? t.accent : t.fill} delay={4 + k * 3} />
          </g>
        );
      })}
      <Txt x={195} y={890} size={56} delay={20}>
        stand up
      </Txt>
      <Txt x={790} y={890} size={56} delay={70}>
        chair in
      </Txt>
    </>
  );
};

/** "Another part is social learning." */
const Social: React.FC = () => {
  const t = useT();
  return (
    <>
      <S d="M270 470 Q385 330 500 430" delay={22} dash="2 22" stroke={t.accent} sw={t.sw} />
      <S d="M500 430 Q615 330 730 470" delay={28} dash="2 22" stroke={t.accent} sw={t.sw} />
      <Figure x={270} y={760} delay={0} />
      <Figure x={500} y={720} delay={6} color={t.accent} />
      <Figure x={730} y={760} delay={12} />
    </>
  );
};

/** "Many of us were taught this as children," */
const Taught: React.FC = () => {
  const t = useT();
  const a = useRamp(18, 34);
  const b = useRamp(52, 68);
  return (
    <>
      <Figure x={260} y={430} s={1} delay={0} />
      <Figure x={740} y={470} s={0.62} delay={8} color={t.accent} />
      <g transform="translate(0 0)">
        <Table x={260} y={640} s={0.42} delay={2} />
        <Chair x={lerp(410, 330, a)} y={690} s={0.42} delay={6} />
        <Table x={740} y={640} s={0.42} delay={10} />
        <Chair x={lerp(890, 810, b)} y={690} s={0.42} delay={14} />
        <S d={`M60 ${FLOOR - 50} H940`} delay={0} sw={t.sw * 0.6} />
      </g>
      <S d="M380 300 Q500 220 620 300" delay={38} stroke={t.accent} sw={t.sw} />
      <S d="M620 300 l-55 -10 M620 300 l-25 -50" delay={46} stroke={t.accent} sw={t.sw} />
    </>
  );
};

/** "and we absorb small rules about shared spaces." */
const Grid: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  return (
    <>
      {Array.from({ length: 9 }).map((_, k) => {
        const col = k % 3;
        const row = Math.floor(k / 3);
        const x = 200 + col * 300;
        const y = 220 + row * 290;
        const p = interpolate(f, [20 + k * 6, 30 + k * 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
        return (
          <Pop key={k} delay={k * 2} cx={x} cy={y}>
            <rect x={x - 135} y={y - 125} width={270} height={250} rx={30} fill={t.card} stroke={t.id === "paper" ? t.ink : "none"} strokeWidth={4} />
            <Table x={x - 25} y={y - 10} s={0.24} delay={k * 2} />
            <Chair x={lerp(x + 85, x + 40, p)} y={y + 12} s={0.24} delay={k * 2 + 2} color={p >= 1 ? t.accent : undefined} />
          </Pop>
        );
      })}
    </>
  );
};

/** "Following them can feel considerate." */
const Considerate: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const beat = 1 + 0.04 * Math.sin(f / 4);
  return (
    <>
      <g transform={`translate(500 520) scale(${beat}) translate(-500 -520)`}>
        <S
          d="M500 760 C220 580 220 330 390 330 C450 330 485 365 500 405 C515 365 550 330 610 330 C780 330 780 580 500 760 Z"
          fill={t.accent}
          delay={6}
          len={t.drawFrames * 1.5}
          stroke={t.id === "neon" ? t.accent : t.ink}
        />
      </g>
      {Array.from({ length: 6 }).map((_, k) => {
        const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
        const r1 = 330;
        const r2 = 400;
        return (
          <S
            key={k}
            d={`M${500 + Math.cos(a) * r1} ${530 + Math.sin(a) * r1} L${500 + Math.cos(a) * r2} ${530 + Math.sin(a) * r2}`}
            delay={30 + k}
            stroke={t.id === "bold" ? t.fill : t.accent}
          />
        );
      })}
    </>
  );
};

/** "There may also be a sense of closure." */
const Closure: React.FC = () => {
  const t = useT();
  const draw = useDraw(0, 20) * 0.8;
  const close = useRamp(34, 54, Easing.inOut(Easing.cubic)) * 0.2;
  const p = draw + close;
  const done = usePop(56);
  return (
    <>
      <path
        d="M500 500 m0 -300 a300 300 0 1 1 -0.1 0"
        pathLength={1}
        strokeDasharray={`${p} 1`}
        fill="none"
        stroke={p > 0.99 ? t.accent : t.ink}
        strokeWidth={t.sw * 2}
        strokeLinecap="round"
      />
      <g opacity={Math.min(1, done)} transform={`translate(500 500) scale(${done}) translate(-500 -500)`}>
        <Icon icon={Check} x={500} y={500} size={360} delay={56} color={t.accent} len={10} />
      </g>
    </>
  );
};

/** "A chair left out can feel like an unfinished task," */
const Unfinished: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const fill = interpolate(f, [10, 40], [0, 0.9], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const jitter = f > 40 ? Math.sin(f * 1.3) * 4 : 0;
  return (
    <>
      <Table x={420} y={290} s={0.55} delay={0} />
      <Chair x={690} y={335} s={0.55} delay={4} color={t.accent} />
      <S d="M60 420 H940" delay={0} sw={t.sw * 0.6} />
      <S d="M170 600 H830 Q870 600 870 640 Q870 680 830 680 H170 Q130 680 130 640 Q130 600 170 600 Z" fill={t.card} delay={8} />
      <rect x={150} y={615} width={Math.max(0, 700 * fill) + jitter} height={50} rx={25} fill={t.accent} />
      <Txt x={500} y={820} size={110} delay={12} font="caption">
        {`${Math.round(fill * 100)}%`}
      </Txt>
    </>
  );
};

/** "and that nags at some people more than others." */
const Nags: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  const swing = Math.sin(f / 2.2) * 14 * (f > 10 ? 1 : 0);
  const count = f < 30 ? 1 : f < 50 ? 2 : 3;
  return (
    <>
      <g transform={`rotate(${swing} 500 230)`}>
        <Icon icon={Bell} x={500} y={500} size={560} delay={0} />
      </g>
      <Pop delay={14} cx={700} cy={290}>
        <circle cx={700} cy={290} r={95} fill={t.accent} stroke={t.ink} strokeWidth={t.id === "bold" ? t.sw : 0} />
        <Txt x={700} y={330} size={120} color="#fff" font="caption">
          {String(count)}
        </Txt>
      </Pop>
    </>
  );
};

/** "So a pushed-in chair is rarely about the chair." */
const NotTheChair: React.FC = () => {
  const t = useT();
  const m = useRamp(44, 64);
  return (
    <>
      <g transform={`translate(${lerp(500, 260, m)} ${lerp(560, 560, m)}) scale(${lerp(1.5, 0.8, m)})`}>
        <Chair x={0} y={0} delay={0} />
      </g>
      <S d="M400 520 H600" delay={58} stroke={t.accent} sw={t.sw * 1.4} />
      <S d="M600 520 l-50 -45 M600 520 l-50 45" delay={64} stroke={t.accent} sw={t.sw * 1.4} />
      <Icon icon={Brain} x={760} y={510} size={330} delay={62} color={t.id === "bold" ? t.fill : t.ink} />
    </>
  );
};

/** "It is a tiny habit, shaped over years," */
const Years: React.FC = () => {
  const t = useT();
  const g = useRamp(16, 90, Easing.inOut(Easing.quad));
  const x = lerp(150, 850, g);
  const r = lerp(14, 70, g);
  const ticks: [number, string, number][] = [
    [150, "age 5", 6],
    [500, "15", 14],
    [850, "30", 22],
  ];
  return (
    <>
      <S d="M120 560 H880" delay={0} />
      {ticks.map(([tx, label, d]) => (
        <React.Fragment key={label}>
          <S d={`M${tx} 520 V600`} delay={d} />
          <Txt x={tx} y={690} size={64} delay={d}>
            {label}
          </Txt>
        </React.Fragment>
      ))}
      <circle cx={x} cy={560 - r - 10} r={r} fill={t.accent} stroke={t.ink} strokeWidth={t.id === "bold" ? t.sw * 0.6 : 0} />
      <Txt x={x} y={560 - 2 * r - 40} size={54} delay={20}>
        habit
      </Txt>
    </>
  );
};

/** "that says a lot about how our brains turn about 20 small choices a day into autopilot." */
const Autopilot: React.FC<{ autopilotAt: number }> = ({ autopilotAt }) => {
  const t = useT();
  const f = useCurrentFrame();
  const filled = Math.floor(interpolate(f, [60, 105], [0, 20], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const on = useRamp(autopilotAt, autopilotAt + 8);
  return (
    <>
      {Array.from({ length: 20 }).map((_, k) => {
        const col = k % 5;
        const row = Math.floor(k / 5);
        const x = 230 + col * 135;
        const y = 150 + row * 120;
        const lit = k < filled;
        return (
          <Pop key={k} delay={k} cx={x} cy={y}>
            <rect x={x - 45} y={y - 45} width={90} height={90} rx={22} fill={lit ? t.accent : t.card} stroke={t.ink} strokeWidth={t.id === "paper" ? 5 : t.id === "bold" ? 8 : 3} />
          </Pop>
        );
      })}
      <Txt x={500} y={760} size={130} delay={58} font="caption">
        {`${filled}/day`}
      </Txt>
      <Pop delay={autopilotAt - 20} cx={500} cy={880}>
        <rect x={330} y={830} width={340} height={110} rx={55} fill={on > 0.5 ? t.accent : t.card} stroke={t.ink} strokeWidth={t.id === "bold" ? t.sw : 5} />
        <circle cx={lerp(385, 615, on)} cy={885} r={42} fill={t.id === "neon" ? "#fff" : t.fill} stroke={t.ink} strokeWidth={t.id === "bold" ? t.sw * 0.6 : 4} />
        <Txt x={500} y={1010} size={60} delay={autopilotAt - 20}>
          AUTOPILOT
        </Txt>
      </Pop>
    </>
  );
};

export type BeatDef = { id: string; startMs: number; C: React.FC<any>; props?: Record<string, unknown> };

/** Beat starts come from the Brian words.json timings (one visual per sentence). */
export const BEATS: BeatDef[] = [
  { id: "push-in", startMs: 0, C: PushIn },
  { id: "nobody-asked", startMs: 3566, C: NobodyAsked },
  { id: "nobody-watching", startMs: 5577, C: NobodyWatching },
  { id: "habit", startMs: 7140, C: Habit },
  { id: "repetitions", startMs: 9830, C: Repetitions },
  { id: "dominoes", startMs: 14587, C: Dominoes },
  { id: "social", startMs: 17800, C: Social },
  { id: "taught", startMs: 20176, C: Taught },
  { id: "grid", startMs: 22840, C: Grid },
  { id: "considerate", startMs: 25784, C: Considerate },
  { id: "closure", startMs: 28613, C: Closure },
  { id: "unfinished", startMs: 31440, C: Unfinished },
  { id: "nags", startMs: 34580, C: Nags },
  { id: "not-the-chair", startMs: 37013, C: NotTheChair },
  { id: "years", startMs: 40453, C: Years },
  { id: "autopilot", startMs: 43712, C: Autopilot, props: { autopilotAt: Math.round(((48480 - 43712) / 1000) * 30) } },
];
