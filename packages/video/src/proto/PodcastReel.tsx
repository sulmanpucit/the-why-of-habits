/**
 * Reel 3, "Podcast split-screen": Leo on a blue card (top), Mia on an orange card (bottom), each
 * at a sticker mic. The speaking card lifts with a pink halo, its waveform bars follow the voice
 * loudness, and a kinetic caption pops word by word in the centre seam.
 */
import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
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
  type Speaker,
  textWidth,
} from "./data";
import { Bean, beanPose } from "./sticker/Bean";
import { STICKER_FONT } from "./sticker/fonts";
import { CLAMP, popOut, squashPop } from "./sticker/motion";
import { Burst, Paper } from "./sticker/Paper";
import { POP, SPEAKER } from "./sticker/palette";
import { StickerPath, stickerBox, StickerText } from "./sticker/Sticker";

const CARD = {
  leo: { x: 60, y: 300, w: 960, h: 560 },
  mia: { x: 60, y: 1040, w: 960, h: 560 },
} as const;
const SEAM_Y = (CARD.leo.y + CARD.leo.h + CARD.mia.y) / 2;
const CAP_MAX_W = 860;
const CAP_SIZE = 108;

interface Chunk {
  line: number;
  words: number[];
  startMs: number;
  size: number;
}

export interface PodcastProps {
  data: Dialogue;
  chunks: Chunk[];
  [key: string]: unknown;
}

export const podcastDefaults: PodcastProps = { data: FALLBACK, chunks: [] };

export const calcPodcast: CalculateMetadataFunction<PodcastProps> = async () => {
  const data = await loadDialogue();
  const ok = await fontsReady();
  const chunks: Chunk[] = [];
  data.lines.forEach((line, li) => {
    let cur: number[] = [];
    const flush = () => {
      if (!cur.length) return;
      const text = cur.map((i) => line.words[i]!.display).join(" ");
      const raw = ok ? textWidth(text, { fontSize: CAP_SIZE, fontWeight: 800 }) : text.length * CAP_SIZE * 0.55;
      // wider word gap than a space (0.4em) plus the halo strokes on both ends
      const w = raw * 1.06 + (cur.length - 1) * CAP_SIZE * 0.18 + CAP_SIZE * 0.45;
      chunks.push({
        line: li,
        words: cur,
        startMs: line.words[cur[0]!]!.startMs,
        size: Math.min(CAP_SIZE, Math.floor((CAP_SIZE * CAP_MAX_W) / Math.max(1, w))),
      });
      cur = [];
    };
    line.words.forEach((w, i) => {
      cur.push(i);
      const chars = cur.map((k) => line.words[k]!.display).join(" ").length;
      if (/[.?!,]$|\.\.\.$/.test(w.display) || cur.length >= 3 || chars >= 14) flush();
    });
    flush();
  });
  return {
    durationInFrames: Math.ceil(((data.durationMs + END_HOLD_MS) / 1000) * data.fps),
    fps: data.fps,
    props: { data, chunks },
  };
};

/** 0..1 "this card is on air", springing in before the line and out after it. */
function onAir(d: Dialogue, who: Speaker, frame: number, fps: number): number {
  let v = 0;
  for (const l of d.lines) {
    if (l.speaker !== who) continue;
    const s = frameAt(l.startMs, fps) - 6;
    const e = frameAt(l.endMs, fps) + 4;
    if (frame < s - 1 || frame > e + 40) continue;
    const inn = spring({ frame: frame - s, fps, config: { damping: 10, stiffness: 160 } });
    const out = spring({ frame: frame - e, fps, config: { damping: 16, stiffness: 120 } });
    v = Math.max(v, inn * (1 - out));
  }
  return v;
}

const Mic: React.FC<{ tilt: number }> = ({ tilt }) => (
  <svg viewBox="-80 -120 160 340" width={150} height={319} style={{ overflow: "visible" }}>
    <path d="M0 40 V210" stroke={POP.white} strokeWidth={44} strokeLinecap="round" />
    <path d="M0 40 V210" stroke={POP.ink} strokeWidth={26} strokeLinecap="round" />
    <path d="M0 40 V210" stroke="#5B5B66" strokeWidth={10} strokeLinecap="round" />
    <g transform={`rotate(${tilt})`}>
      <StickerPath
        d="M-44 -70 C-44 -128 44 -128 44 -70 V10 C44 62 -44 62 -44 10 Z"
        fill="#3B3B46"
        shade="#24242C"
        outline={9}
        halo={10}
        shadeOffset={[-8, -10]}
        gloss={["M-26 -74 Q-24 -100 -6 -106"]}
        glossWidth={9}
      />
      {[-72, -50, -28, -6].map((y) => (
        <path key={y} d={`M-30 ${y} H30`} stroke="#6E6E7C" strokeWidth={6} strokeLinecap="round" />
      ))}
      <rect x={-50} y={0} width={100} height={22} rx={11} fill={POP.lime} stroke={POP.ink} strokeWidth={7} />
    </g>
  </svg>
);

const Waveform: React.FC<{ d: Dialogue; who: Speaker; frame: number; air: number }> = ({ d, who, frame, air }) => {
  const env = d.envelopes[who] ?? [];
  const N = 11;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, height: 220 }}>
      {Array.from({ length: N }, (_, i) => {
        // newest sample in the middle, history spreading out to both sides
        const age = Math.abs(i - (N - 1) / 2) * 2;
        const v = env[Math.max(0, frame - age)] ?? 0;
        const h = 24 + Math.pow(v, 0.7) * 180 * (0.55 + 0.45 * air);
        return (
          <div
            key={i}
            style={{
              width: 20,
              height: h,
              borderRadius: 10,
              background: POP.white,
              border: `5px solid ${POP.ink}`,
              boxShadow: `3px 4px 0 ${POP.ink}`,
            }}
          />
        );
      })}
    </div>
  );
};

const HostCard: React.FC<{ d: Dialogue; who: Speaker }> = ({ d, who }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const c = CARD[who];
  const sw = SPEAKER[who];
  const air = onAir(d, who, frame, fps);
  const enter = squashPop(frame, who === "leo" ? 0 : 4, fps, { damping: 11, stiffness: 140 });
  const top = who === "leo";
  const beanSize = 700;
  const bs = beanSize / 520;
  const charCx = top ? 300 : 660;
  const pose = beanPose(d, who, frame, fps, top ? 6 : 10);
  const halo = 11 + air * 6;
  return (
    <div
      style={{
        position: "absolute",
        left: c.x,
        top: c.y,
        width: c.w,
        height: c.h,
        translate: `${(1 - enter.s) * (top ? -1100 : 1100)}px ${-air * 12}px`,
        scale: `${enter.sx * (1 + air * 0.012)} ${enter.sy * (1 + air * 0.012)}`,
        rotate: `${(top ? -0.8 : 0.8) * air}deg`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          ...stickerBox(sw.fill, {
            radius: 56,
            outline: 10,
            halo,
            haloColor: air > 0.5 ? POP.pink : POP.white,
            shadow: [9 + air * 6, 13 + air * 8],
          }),
          backgroundImage: `radial-gradient(circle at ${top ? "78% 30%" : "22% 70%"}, rgba(255,255,255,0.22) 0 120px, rgba(255,255,255,0) 121px), radial-gradient(circle at ${
            top ? "62% 92%" : "40% 10%"
          }, rgba(0,0,0,0.08) 0 70px, rgba(0,0,0,0) 71px), linear-gradient(0deg, ${sw.shade} 0 9%, ${sw.fill} 9.3%)`,
          overflow: "hidden",
        }}
      >
        {/* gloss */}
        <div
          style={{
            position: "absolute",
            left: 34,
            top: 22,
            width: 120,
            height: 16,
            borderRadius: 8,
            background: POP.white,
            rotate: "-6deg",
            opacity: 0.9,
          }}
        />
        <div style={{ position: "absolute", left: 22, top: 50, width: 16, height: 16, borderRadius: 8, background: POP.white, opacity: 0.9 }} />
        {/* host */}
        <div style={{ position: "absolute", left: charCx - 260 * bs, top: 78 - (top ? 118 : 170) * bs }}>
          <Bean who={who} facing={top ? 1 : -1} size={beanSize} pose={pose} />
        </div>
        <div style={{ position: "absolute", left: top ? charCx + 150 : charCx - 300, top: 300, rotate: `${top ? 8 : -8}deg` }}>
          <Mic tilt={top ? -18 : 18} />
        </div>
        {/* waveform */}
        <div
          style={{
            position: "absolute",
            left: top ? 600 : 70,
            top: 240,
            opacity: interpolate(air, [0, 1], [0.55, 1], CLAMP),
          }}
        >
          <Waveform d={d} who={who} frame={frame} air={air} />
        </div>
      </div>
      {/* name tag */}
      <div
        style={{
          position: "absolute",
          left: top ? undefined : 40,
          right: top ? 90 : undefined,
          top: top ? 38 : 30,
          display: "flex",
          alignItems: "baseline",
          gap: 14,
          padding: "6px 26px 0",
          ...stickerBox(POP.white, { radius: 30, outline: 7, halo: 0, shadow: [5, 7] }),
          rotate: `${top ? 3 : -3}deg`,
        }}
      >
        <span style={{ fontFamily: STICKER_FONT, fontWeight: 800, fontSize: 50, color: sw.fill, WebkitTextStroke: `8px ${POP.ink}`, paintOrder: "stroke fill" }}>
          {sw.name}
        </span>
        <span style={{ fontFamily: STICKER_FONT, fontWeight: 800, fontSize: 30, color: POP.ink }}>{sw.role}</span>
        <span
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            background: POP.pink,
            border: `4px solid ${POP.ink}`,
            alignSelf: "center",
            opacity: air > 0.5 ? (Math.floor(frame / 12) % 2 ? 1 : 0.35) : 0.15,
          }}
        />
      </div>
    </div>
  );
};

const SeamCaption: React.FC<{ d: Dialogue; chunks: Chunk[] }> = ({ d, chunks }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = msAt(frame, fps);
  const ci = lineIndexAt(chunks, ms, 0);
  if (ci < 0) return null;
  const chunk = chunks[ci]!;
  const line = d.lines[chunk.line]!;
  const sw = SPEAKER[line.speaker];
  const next = chunks[ci + 1];
  const end = next ? frameAt(next.startMs, fps) : frameAt(line.endMs + 900, fps);
  const out = next ? 1 : popOut(frame, end, 6);
  const rot = ci % 2 ? 2.5 : -2.5;
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE_ZONE.left,
        right: SAFE_ZONE.right,
        top: SEAM_Y - 80,
        height: 160,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: `0 ${chunk.size * 0.4}px`,
        rotate: `${rot}deg`,
        scale: `${out}`,
      }}
    >
      {chunk.words.map((wi) => {
        const w = line.words[wi]!;
        const at = frameAt(w.startMs, fps) - 2;
        const p = squashPop(frame, at, fps, { damping: 8, stiffness: 300, amount: 2.4 });
        const live = ms <= w.endMs + 100 && ms >= w.startMs - 40;
        return (
          <span key={wi} style={{ display: "inline-block", visibility: frame < at ? "hidden" : "visible", scale: `${p.sx} ${p.sy}`, transformOrigin: "center bottom", translate: `0 ${live ? -6 : 0}px` }}>
            <StickerText size={chunk.size} color={live ? sw.fill : POP.white}>
              {w.display}
            </StickerText>
          </span>
        );
      })}
    </div>
  );
};

const ClipPill: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = squashPop(frame, 8, fps, { damping: 9, stiffness: 180 });
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE_ZONE.left + 10,
        top: SAFE_ZONE.top + 6,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "4px 26px 0 14px",
        ...stickerBox(POP.lime, { radius: 34, outline: 8, halo: 9, shadow: [6, 9] }),
        rotate: `${-3 + (1 - p.s) * -12}deg`,
        scale: `${p.sx} ${p.sy}`,
        transformOrigin: "left center",
        zIndex: 5,
      }}
    >
      <span
        style={{
          ...stickerBox(POP.pink, { radius: 20, outline: 5, halo: 0, shadow: [3, 4] }),
          padding: "2px 12px 0",
          fontFamily: STICKER_FONT,
          fontWeight: 800,
          fontSize: 28,
          color: POP.white,
          WebkitTextStroke: `6px ${POP.ink}`,
          paintOrder: "stroke fill",
        }}
      >
        CLIP
      </span>
      <span style={{ fontFamily: STICKER_FONT, fontWeight: 800, fontSize: 36, color: POP.ink }}>{title}</span>
    </div>
  );
};

export const PodcastReel: React.FC<PodcastProps> = ({ data, chunks }) => {
  const { fps } = useVideoConfig();
  const last = data.lines[data.lines.length - 1];
  return (
    <AbsoluteFill>
      <Audio src={staticFile(AUDIO_SRC)} />
      <Paper
        seed="pod"
        anchors={[
          { x: 980, y: 250, r: 44, color: POP.orange },
          { x: 40, y: 950, r: 40, color: POP.pink },
          { x: 1050, y: 960, r: 46, color: POP.lime },
          { x: 120, y: 1760, r: 50, color: POP.blue },
          { x: 930, y: 1770, r: 44, color: POP.pink },
        ]}
      />
      <HostCard d={data} who="mia" />
      <HostCard d={data} who="leo" />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {last ? (
          <>
            <Burst x={70} y={SEAM_Y} at={frameAt(last.words[last.words.length - 1]!.startMs, fps)} seed="pod-close-l" radius={140} />
            <Burst x={1010} y={SEAM_Y} at={frameAt(last.words[last.words.length - 1]!.startMs, fps) + 3} seed="pod-close-r" radius={140} />
          </>
        ) : null}
      </svg>
      <SeamCaption d={data} chunks={chunks} />
      <ClipPill title="Why do people ghost?" />
    </AbsoluteFill>
  );
};
