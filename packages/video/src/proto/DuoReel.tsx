/**
 * Reel 1, "Cartoon duo": Mia and Leo stand on a sticker rug and talk. The current line sits in a
 * comic bubble above the speaker with the active word highlighted; key facts pop in as sticker
 * cards between them, each with a lime/pink splatter burst.
 */
import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { SAFE_ZONE } from "@pe/core";
import {
  AUDIO_SRC,
  type Dialogue,
  END_HOLD_MS,
  FALLBACK,
  fontsReady,
  frameAt,
  lineIndexAt,
  loadDialogue,
  msAt,
  pageWords,
  wordIndexAt,
  wrap,
} from "./data";
import { Bean, beanPose } from "./sticker/Bean";
import { GhostSticker } from "./sticker/Ghost";
import { STICKER_FONT } from "./sticker/fonts";
import { CLAMP, popOut, squashPop } from "./sticker/motion";
import { Burst, Paper } from "./sticker/Paper";
import { POP, SPEAKER, SWATCH } from "./sticker/palette";
import { StickerPath, stickerBox, StickerText } from "./sticker/Sticker";

const BUBBLE_FONT = { fontSize: 76, fontWeight: 800 };
const LINE_H = 86;
const PAD_X = 44;
const PAD_Y = 30;
const BUBBLE_BOTTOM = 975;
const MAX_TEXT_W = 960 - 80 - PAD_X * 2 - 20;

interface Page {
  line: number;
  words: number[];
  rows: number[][];
  width: number;
  startMs: number;
}

export interface DuoProps {
  data: Dialogue;
  pages: Page[];
  [key: string]: unknown;
}

export const duoDefaults: DuoProps = { data: FALLBACK, pages: [] };

export const calcDuo: CalculateMetadataFunction<DuoProps> = async () => {
  const data = await loadDialogue();
  const ok = await fontsReady();
  const pages: Page[] = [];
  data.lines.forEach((line, li) => {
    for (const p of pageWords(line, 8)) {
      const tokens = p.map((i) => line.words[i]!.display);
      const { rows, widest } = ok
        ? wrap(tokens, BUBBLE_FONT, MAX_TEXT_W)
        : { rows: [tokens.map((_, i) => i)], widest: MAX_TEXT_W };
      pages.push({
        line: li,
        words: p,
        rows: rows.map((r) => r.map((i) => p[i]!)),
        width: Math.ceil(widest),
        startMs: line.words[p[0]!]!.startMs,
      });
    }
  });
  return {
    durationInFrames: Math.ceil(((data.durationMs + END_HOLD_MS) / 1000) * data.fps),
    fps: data.fps,
    props: { data, pages },
  };
};

const CHAR = { mia: { cx: 285 }, leo: { cx: 795 } } as const;
const FEET_Y = 1598;
const BEAN_SIZE = 500;

/** Bubble outline: rounded rectangle with a tail leaving the bottom edge toward (tipX, tipY). */
const bubblePath = (x: number, y: number, w: number, h: number, r: number, baseX: number, tipX: number, tipY: number) => {
  const b = y + h;
  const bw = 44;
  return (
    `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${b - r} Q${x + w} ${b} ${x + w - r} ${b} ` +
    `H${baseX + bw} Q${baseX + bw * 0.4} ${b + (tipY - b) * 0.35} ${tipX} ${tipY} ` +
    `Q${baseX - bw * 0.2} ${b + (tipY - b) * 0.25} ${baseX - bw} ${b} ` +
    `H${x + r} Q${x} ${b} ${x} ${b - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`
  );
};

const Bubble: React.FC<{ data: Dialogue; pages: Page[] }> = ({ data, pages }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = msAt(frame, fps);
  const pi = lineIndexAt(pages, ms, 140);
  if (pi < 0) return null;
  const page = pages[pi]!;
  const line = data.lines[page.line]!;
  const who = line.speaker;
  const sw = SPEAKER[who];
  const firstOfLine = pi === 0 || pages[pi - 1]!.line !== page.line;
  const start = frameAt(page.startMs - 140, fps);
  const next = pages[pi + 1];
  const nextLine = next && next.line !== page.line;
  const end = next ? frameAt(next.startMs - 140, fps) : Infinity;

  const p = squashPop(frame, start, fps, firstOfLine ? { damping: 9, stiffness: 190 } : { damping: 12, stiffness: 260 });
  const sc = firstOfLine ? p : { sx: 0.9 + p.sx * 0.1, sy: 0.9 + p.sy * 0.1 };
  const out = nextLine ? popOut(frame, end - 5, 5) : 1;

  const rowsH = page.rows.length * LINE_H;
  const w = Math.max(360, page.width + PAD_X * 2);
  const h = rowsH + PAD_Y * 2;
  const x = who === "mia" ? 80 : 960 - w;
  const y = BUBBLE_BOTTOM - h;
  const tipX = CHAR[who].cx + (who === "mia" ? 40 : -40);
  const tipY = 1125;
  const baseX = Math.min(x + w - 80, Math.max(x + 80, who === "mia" ? x + 150 : x + w - 150));
  const tilt = (who === "mia" ? -1.6 : 1.6) * (1 - p.s * 0.6);

  const wi = wordIndexAt(line.words, ms);
  return (
    <AbsoluteFill
      style={{
        transformOrigin: `${baseX}px ${BUBBLE_BOTTOM}px`,
        scale: `${sc.sx * out} ${sc.sy * out}`,
        rotate: `${tilt}deg`,
      }}
    >
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <StickerPath
          d={bubblePath(x, y, w, h, 46, baseX, tipX, tipY)}
          fill={POP.white}
          shade={"#EFE7DA"}
          shadeOffset={[-8, -12]}
          gloss={[`M${x + 30} ${y + 60} Q${x + 34} ${y + 30} ${x + 70} ${y + 24}`]}
          glossWidth={10}
        />
      </svg>
      {/* speaker tag */}
      <div
        style={{
          position: "absolute",
          left: who === "mia" ? x + 26 : x + w - 170,
          top: y - 54,
          rotate: who === "mia" ? "-6deg" : "5deg",
          padding: "2px 26px 0",
          ...stickerBox(sw.fill, { radius: 30, outline: 7, halo: 7, shadow: [5, 7] }),
          fontFamily: STICKER_FONT,
          fontWeight: 800,
          fontSize: 40,
          color: POP.white,
          WebkitTextStroke: `8px ${POP.ink}`,
          paintOrder: "stroke fill",
          letterSpacing: 2,
        }}
      >
        {sw.name}
      </div>
      <div style={{ position: "absolute", left: x + PAD_X, top: y + PAD_Y, width: w - PAD_X * 2 }}>
        {page.rows.map((row, ri) => (
          <div
            key={ri}
            style={{
              height: LINE_H,
              display: "flex",
              justifyContent: "flex-start",
              alignItems: "center",
              gap: "0 0.26em",
              isolation: "isolate",
              fontFamily: STICKER_FONT,
              fontWeight: BUBBLE_FONT.fontWeight,
              fontSize: BUBBLE_FONT.fontSize,
              lineHeight: 1,
              whiteSpace: "pre",
            }}
          >
            {row.map((idx) => {
              const word = line.words[idx]!;
              const active = idx === wi && ms <= word.endMs + 180;
              const spoken = idx <= wi;
              const wf = frameAt(word.startMs, fps);
              const k = squashPop(frame, wf, fps, { damping: 8, stiffness: 260 });
              const hl = active ? k.s : 0;
              return (
                <span key={idx} style={{ position: "relative", display: "inline-block" }}>
                  {active ? (
                    <span
                      style={{
                        position: "absolute",
                        left: -10,
                        right: -10,
                        top: 4,
                        bottom: -2,
                        borderRadius: 18,
                        zIndex: -1,
                        background: sw.fill,
                        border: `5px solid ${POP.ink}`,
                        scale: `${hl} ${hl}`,
                        rotate: `${who === "mia" ? -2 : 2}deg`,
                      }}
                    />
                  ) : null}
                  <span
                    style={{
                      position: "relative",
                      color: active ? POP.white : spoken ? POP.ink : "#C8BCAA",
                      WebkitTextStroke: active ? `9px ${POP.ink}` : undefined,
                      paintOrder: "stroke fill",
                      display: "inline-block",
                      translate: `0 ${active ? -4 * k.s : 0}px`,
                    }}
                  >
                    {word.display}
                  </span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const FactCard: React.FC<{ data: Dialogue }> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      {data.lines.map((line, li) => {
        if (!line.card) return null;
        const keyWord = line.words[Math.min(line.words.length - 1, 2)]!;
        const at = frameAt(keyWord.startMs, fps);
        const end = frameAt((data.lines[li + 1]?.startMs ?? line.endMs + 400) - 160, fps);
        if (frame < at - 1 || frame > end + 8) return null;
        const p = squashPop(frame, at, fps, { damping: 8, stiffness: 200, amount: 2 });
        const out = popOut(frame, end, 7);
        const sw = SWATCH[line.card.color];
        const rot = li % 4 === 1 ? -5 : 4;
        const ink = line.card.color === "lime" ? POP.ink : POP.white;
        return (
          <React.Fragment key={li}>
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <Burst x={510} y={480} at={at} seed={`duo-card-${li}`} radius={250} />
            </svg>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 400,
                display: "flex",
                justifyContent: "center",
                translate: "-30px 0",
              }}
            >
              <div
                style={{
                  padding: "14px 38px 12px",
                  ...stickerBox(sw.fill, { radius: 34 }),
                  backgroundImage: `linear-gradient(160deg, rgba(255,255,255,0.32) 0 18%, rgba(255,255,255,0) 18.5%), linear-gradient(0deg, ${sw.shade} 0 14%, ${sw.fill} 14.5%)`,
                  rotate: `${rot + (1 - p.s) * -18}deg`,
                  scale: `${p.sx * out} ${p.sy * out}`,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontFamily: STICKER_FONT,
                    fontWeight: 800,
                    fontSize: 34,
                    letterSpacing: 3,
                    textTransform: "uppercase",
                    color: ink,
                    opacity: 0.9,
                    marginBottom: -4,
                  }}
                >
                  {line.card.kicker}
                </div>
                <StickerText size={64} color={line.card.color === "lime" ? POP.white : POP.white} halo={0} drop={0}>
                  {line.card.label}
                </StickerText>
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
};

const Characters: React.FC<{ data: Dialogue }> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = BEAN_SIZE / 520;
  const place = (cx: number): React.CSSProperties => ({
    position: "absolute",
    left: cx - 260 * s,
    top: FEET_Y - 570 * s,
  });
  return (
    <>
      <div style={place(CHAR.mia.cx)}>
        <Bean who="mia" facing={1} size={BEAN_SIZE} pose={beanPose(data, "mia", frame, fps, 0)} />
      </div>
      <div style={place(CHAR.leo.cx)}>
        <Bean who="leo" facing={-1} size={BEAN_SIZE} pose={beanPose(data, "leo", frame, fps, 5)} />
      </div>
    </>
  );
};

const Rug: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = squashPop(frame, 0, fps, { damping: 12, stiffness: 150 });
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <g transform={`translate(540 1600) scale(${p.sx} ${p.sy})`}>
        <StickerPath
          d="M-470 0 C-470 -64 -250 -92 0 -92 C250 -92 470 -64 470 0 C470 64 250 92 0 92 C-250 92 -470 64 -470 0 Z"
          fill={POP.lime}
          shade={POP.limeDark}
          shadeOffset={[-10, -14]}
          gloss={["M-380 -38 Q-300 -70 -180 -78"]}
        />
      </g>
    </svg>
  );
};

/** A ghost sticker floats in at the first "ghost", and briefly vanishes on "vanishing". */
const FloatingGhost: React.FC<{ data: Dialogue }> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = data.lines.flatMap((l) => l.words);
  const first = words.find((w) => /^ghost/i.test(w.text));
  if (!first) return null;
  const at = frameAt(first.startMs, fps);
  if (frame < at) return null;
  const p = squashPop(frame, at, fps, { damping: 7, stiffness: 180, amount: 2 });
  const van = words.find((w) => /^vanish/i.test(w.text));
  const vf = van ? frameAt(van.startMs, fps) : Infinity;
  const gone = interpolate(frame, [vf, vf + 5, vf + 26, vf + 32], [1, 0.08, 0.08, 1], CLAMP);
  return (
    <div
      style={{
        position: "absolute",
        left: 800,
        top: 236,
        opacity: gone,
        scale: `${p.sx} ${p.sy}`,
        rotate: `${Math.sin(frame / 11) * 8}deg`,
        translate: `${Math.sin(frame / 23) * 14}px ${Math.sin(frame / 9) * 10}px`,
      }}
    >
      <GhostSticker size={130} wobble={Math.sin(frame / 4)} />
    </div>
  );
};

const SeriesPill: React.FC<{ title: string }> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = squashPop(frame, 3, fps, { damping: 9 });
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE_ZONE.left + 20,
        top: SAFE_ZONE.top + 40,
        padding: "6px 30px 2px",
        ...stickerBox(POP.pink, { radius: 40, outline: 8, halo: 9, shadow: [6, 9] }),
        rotate: `${-4 + (1 - p.s) * 10}deg`,
        scale: `${p.sx} ${p.sy}`,
        transformOrigin: "left center",
        fontFamily: STICKER_FONT,
        fontWeight: 800,
        fontSize: 38,
        color: POP.white,
        WebkitTextStroke: `8px ${POP.ink}`,
        paintOrder: "stroke fill",
        letterSpacing: 1,
      }}
    >
      WHY WE GHOST
    </div>
  );
};

export const DuoReel: React.FC<DuoProps> = ({ data, pages }) => {
  const { fps } = useVideoConfig();
  const last = data.lines[data.lines.length - 1];
  return (
    <AbsoluteFill>
      <Audio src={staticFile(AUDIO_SRC)} />
      <Paper
        seed="duo"
        anchors={[
          { x: 120, y: 330, r: 46, color: POP.blue },
          { x: 990, y: 300, r: 38, color: POP.orange },
          { x: 70, y: 1060, r: 40, color: POP.lime },
          { x: 1020, y: 1180, r: 52, color: POP.pink },
          { x: 160, y: 1790, r: 44, color: POP.blue },
          { x: 900, y: 1800, r: 40, color: POP.orange },
          { x: 560, y: 210, r: 14, color: POP.lime },
        ]}
      />
      <Rug />
      <Characters data={data} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
        <Burst x={540} y={700} at={6} seed="duo-open" radius={420} colors={[POP.lime, POP.pink, POP.blue]} />
        {last ? (
          <Burst
            x={540}
            y={700}
            at={frameAt(last.words[last.words.length - 1]!.startMs, fps)}
            seed="duo-close"
            radius={420}
            colors={[POP.lime, POP.pink, POP.orange]}
          />
        ) : null}
      </svg>
      <FactCard data={data} />
      <Bubble data={data} pages={pages} />
      <FloatingGhost data={data} />
      <SeriesPill title={data.title} />
      <Fade />
    </AbsoluteFill>
  );
};

/** Tiny paper flash at the very end so the loop cut feels intentional. */
const Fade: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const o = interpolate(frame, [durationInFrames - 5, durationInFrames - 1], [0, 0.85], CLAMP);
  return o > 0 ? <AbsoluteFill style={{ background: POP.paper, opacity: o }} /> : null;
};
