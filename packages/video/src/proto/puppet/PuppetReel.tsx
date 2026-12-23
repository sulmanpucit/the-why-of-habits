/**
 * Puppet test reel (quick 261222-vxy): the owner's layered puppet explains (George voice, "leo"
 * lines) and listens while the asker speaks ("mia" lines, owl off-screen for now). Lip sync from the
 * per-frame voice envelope plus word timings; blinks, brows, nods, tilt and breathing are seeded or
 * derived from the frame, so any frame renders on its own.
 */
import { loadFont } from "@remotion/google-fonts/Nunito";
import React from "react";
import { AbsoluteFill, Audio, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { SAFE_ZONE } from "@pe/core";
import { END_HOLD_MS, FALLBACK, lineIndexAt, loadDialogue, mouthAt, msAt, pageWords, wordIndexAt, type DLine, type Dialogue } from "../data";
import { PUPPET_DIR, PUPPET_H, PUPPET_W, RIG, SalPuppet, type MouthShape, type PuppetPose } from "./SalPuppet";

const nunito = loadFont("normal", { weights: ["800"], subsets: ["latin"] });

export interface PuppetReelProps {
  data: Dialogue;
  [key: string]: unknown;
}

export const puppetDefaults: PuppetReelProps = { data: FALLBACK };

export const calcPuppet: CalculateMetadataFunction<PuppetReelProps> = async ({ props }) => {
  const data = await loadDialogue(`${PUPPET_DIR}/dialogue.json`);
  await nunito.waitUntilDone().catch(() => undefined);
  const last = data.lines[data.lines.length - 1];
  const endMs = (last?.endMs ?? data.durationMs) + END_HOLD_MS;
  return {
    durationInFrames: Math.max(30, Math.ceil((Math.max(endMs, data.durationMs) / 1000) * data.fps)),
    props: { ...props, data },
  };
};

// ---------------------------------------------------------------- pose from the frame

function blinking(frame: number): boolean {
  let t = 24;
  let k = 0;
  while (t <= frame) {
    if (frame < t + 4) return true;
    t += 84 + Math.floor(random(`sal-blink-${k++}`) * 60);
  }
  return false;
}

const lineAt = (lines: DLine[], ms: number) => lines.findIndex((l) => ms >= l.startMs - 40 && ms <= l.endMs + 60);

function mouthShape(d: Dialogue, frame: number, ms: number): MouthShape {
  const v = mouthAt(d, "leo", frame);
  const li = lineAt(d.lines, ms);
  const line = li >= 0 && d.lines[li]!.speaker === "leo" ? d.lines[li]! : null;
  if (!line || v < 0.12) return "rest";
  const wi = wordIndexAt(line.words, ms);
  const w = wi >= 0 ? line.words[wi]! : null;
  const word = (w?.text ?? "").toLowerCase();
  const into = w ? ms - w.startMs : 999;
  if (into < 70 && /^[mbp]/.test(word)) return "rest";
  if (/^(w|wh)|oo|ou|ow|^o/.test(word) && v > 0.2 && into < 200) return "oo";
  if (v < 0.34) return "slight";
  return "open";
}

const BROWS_ENABLED = false;

function poseAt(d: Dialogue, frame: number, fps: number): PuppetPose {
  const ms = msAt(frame, fps);
  const t = frame / fps;
  const li = lineAt(d.lines, ms);
  const line = li >= 0 ? d.lines[li]! : null;
  const talking = line?.speaker === "leo";
  let mouth = mouthShape(d, frame, ms);

  // listening: a warm closed smile on every other asker line, and after the last line
  const lastEnd = d.lines[d.lines.length - 1]?.endMs ?? 0;
  if (!talking && mouth === "rest") {
    if ((line && line.speaker === "mia" && li % 2 === 0 && ms > line.startMs + 500) || ms > lastEnd + 200) mouth = "smile";
  }

  // brows up at the start of explainer lines that carry a key fact
  let brows = 0;
  // disabled: the brows-up render changes the eyes too, so a brow-only patch ghosts (needs a cleaner variant)
  if (BROWS_ENABLED && line && talking && line.card) {
    brows = interpolate(ms - line.startMs, [0, 160, 700, 900], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  }

  // nods on longer words while talking
  let nod = 0;
  if (line && talking) {
    const wi = wordIndexAt(line.words, ms);
    const w = wi >= 0 ? line.words[wi]! : null;
    if (w && w.text.length > 4) nod = 5 * Math.max(0, Math.sin(Math.min(1, (ms - w.startMs) / 260) * Math.PI));
  }

  const tilt = 1.3 * Math.sin(t * 0.55) + (talking ? 0.8 * Math.sin(t * 2.1 + 1) : 1.2) + (line?.speaker === "mia" ? -1.4 : 0);
  return { mouth, blink: blinking(frame), brows, tilt, nod, breath: (t / 4.2) % 1 };
}

// ---------------------------------------------------------------- set

const Room: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: "linear-gradient(180deg, #2B2A44 0%, #3A3049 55%, #4A3640 100%)" }}>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 620px 520px at 18% 22%, rgba(255,196,122,0.42) 0%, rgba(255,196,122,0) 100%)" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 520px 420px at 88% 58%, rgba(120,170,255,0.16) 0%, rgba(120,170,255,0) 100%)" }} />
    {Array.from({ length: 22 }, (_, i) => {
      const r = (k: string) => random(`sal-bokeh-${i}-${k}`);
      const size = 40 + r("s") * 110;
      const warm = r("c") > 0.35;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: r("x") * 1080 - size / 2,
            top: 120 + r("y") * 1100 - size / 2,
            width: size,
            height: size,
            borderRadius: size,
            background: warm ? "rgba(255,206,140,0.9)" : "rgba(170,200,255,0.8)",
            filter: "blur(10px)",
            opacity: (0.08 + r("o") * 0.16) * (0.8 + 0.2 * Math.sin(t * (0.4 + r("f")) + i)),
          }}
        />
      );
    })}
  </AbsoluteFill>
);

const Caption: React.FC<{ line: DLine; ms: number }> = ({ line, ms }) => {
  const pages = pageWords(line, 6);
  const wi = wordIndexAt(line.words, ms);
  const page = pages.find((p) => p.includes(Math.max(0, wi))) ?? pages[0]!;
  const asker = line.speaker === "mia";
  return (
    <div style={{ position: "absolute", top: SAFE_ZONE.top + 60, left: 90, right: 90, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <div
        style={{
          fontFamily: nunito.fontFamily,
          fontWeight: 800,
          fontSize: 30,
          letterSpacing: 2,
          color: asker ? "#FFD3E2" : "#CFF5EF",
          background: asker ? "rgba(240,98,142,0.35)" : "rgba(47,178,166,0.35)",
          borderRadius: 99,
          padding: "4px 18px",
        }}
      >
        {asker ? "PIP" : "SAL"}
      </div>
      <div
        style={{
          fontFamily: nunito.fontFamily,
          fontWeight: 800,
          fontSize: 58,
          lineHeight: 1.22,
          color: "#fff",
          textAlign: "center",
          background: "rgba(14,14,22,0.42)",
          borderRadius: 22,
          padding: "14px 28px",
          textShadow: "0 2px 10px rgba(0,0,0,0.45)",
          maxWidth: 840,
        }}
      >
        {page.map((i, k) => (
          <span key={i} style={{ opacity: i <= wi ? 1 : 0.38 }}>
            {k ? " " : ""}
            {line.words[i]!.display}
          </span>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- reel

const S = 1.32;
const LEFT = (1080 - PUPPET_W * S) / 2;
const TOP = 1920 - PUPPET_H * S + 90;

export const PuppetReel: React.FC<PuppetReelProps> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = msAt(frame, fps);
  const t = frame / fps;
  const pose = poseAt(data, frame, fps);

  // camera: medium on asker lines, alternate medium / close on explainer lines, slow push-in
  const li = lineIndexAt(data.lines, ms);
  const line = li >= 0 ? data.lines[li]! : null;
  const close = line?.speaker === "leo" && li % 4 === 1;
  const since = line ? Math.max(0, ms - line.startMs) : ms;
  const zoom = (close ? 1.2 : 1.02) + 0.03 * Math.min(1, since / 4000);
  const fx = LEFT + RIG.mouth.x * S;
  const fy = TOP + (RIG.mouth.y + 120) * S;
  const fade = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: "#1c1a2a", opacity: fade }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: `${fx}px ${fy}px` }}>
        <Room t={t} />
        <div style={{ position: "absolute", left: LEFT, top: TOP, transform: `scale(${S})`, transformOrigin: "0 0" }}>
          <SalPuppet pose={pose} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.34) 100%)" }} />
      {line ? <Caption line={line} ms={ms} /> : null}
      <Audio src={staticFile(`${PUPPET_DIR}/dialogue.m4a`)} />
    </AbsoluteFill>
  );
};
