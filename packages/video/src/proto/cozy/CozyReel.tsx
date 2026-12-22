/**
 * Cozy 3D-toy conversation reel (quick 261222-vc1). Prototype only.
 *
 * Pre-generated stills per environment (packages/video/public/proto/cozy/assets, gitignored):
 *   {env}-wide.png, {env}-{who}.png, {env}-{who}-open.png, {env}-{who}-blink.png   (who = nora | pip)
 * Each line cuts to the speaker's close-up; the mouth frame swaps with the voice envelope, the
 * characters blink on a seeded schedule, the camera pushes in slowly, and seeded particles drift.
 * Speakers in dialogue.json keep the shared ids: "mia" = Nora (asks), "leo" = Pip (explains).
 */
import { loadFont } from "@remotion/google-fonts/Nunito";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  Img,
  interpolate,
  random,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SAFE_ZONE } from "@pe/core";
import {
  type Dialogue,
  type DLine,
  END_HOLD_MS,
  FALLBACK,
  lineIndexAt,
  loadDialogue,
  mouthAt,
  msAt,
  pageWords,
  wordIndexAt,
} from "../data";

const nunito = loadFont("normal", { weights: ["800"], subsets: ["latin"] });

export type Env = "campfire" | "cafe" | "desk" | "rooftop" | "park";
type Who = "nora" | "pip";
const WHO: Record<"mia" | "leo", Who> = { mia: "nora", leo: "pip" };

const DIR = "proto/cozy";
const asset = (name: string) => `${DIR}/assets/${name}.png`;

const ENV_FX: Record<Env, { particles: "embers" | "rain" | "dust" | "leaves" | "specks"; warm: string; flicker: number }> = {
  campfire: { particles: "embers", warm: "255,140,60", flicker: 0.14 },
  cafe: { particles: "rain", warm: "255,190,120", flicker: 0.03 },
  desk: { particles: "dust", warm: "255,170,90", flicker: 0.05 },
  rooftop: { particles: "specks", warm: "255,150,110", flicker: 0.02 },
  park: { particles: "leaves", warm: "255,175,90", flicker: 0.02 },
};

export interface CozyProps {
  env: Env;
  data: Dialogue;
  /** Asset names that exist (checked in calculateMetadata), so missing frames fall back cleanly. */
  have: string[];
  [key: string]: unknown;
}

export const cozyDefaults: CozyProps = { env: "campfire", data: FALLBACK, have: [] };

export const calcCozy: CalculateMetadataFunction<CozyProps> = async ({ props }) => {
  const data = await loadDialogue(`${DIR}/dialogue.json`);
  const names = ["wide", "nora", "nora-open", "nora-blink", "pip", "pip-open", "pip-blink"].map((n) => `${props.env}-${n}`);
  const have: string[] = [];
  for (const n of names) {
    try {
      const r = await fetch(staticFile(asset(n)), { method: "HEAD" });
      if (r.ok) have.push(n);
    } catch {
      /* missing */
    }
  }
  await nunito.waitUntilDone().catch(() => undefined);
  const last = data.lines[data.lines.length - 1];
  const endMs = (last?.endMs ?? data.durationMs) + END_HOLD_MS;
  return {
    durationInFrames: Math.max(30, Math.ceil((Math.max(endMs, data.durationMs) / 1000) * data.fps)),
    props: { ...props, data, have },
  };
};

// ---------------------------------------------------------------- shots

interface Shot {
  kind: "wide" | Who;
  startMs: number;
}

/** Opening wide, then the speaker on every line; a wide breather every fourth line and at the end. */
function shots(lines: DLine[]): Shot[] {
  const out: Shot[] = [{ kind: "wide", startMs: 0 }];
  lines.forEach((l, i) => {
    const who = WHO[l.speaker];
    const at = Math.max(0, l.startMs - 120);
    if (i === 0) out.push({ kind: who, startMs: Math.max(1500, l.words[2]?.startMs ?? 1500) });
    else if (i === lines.length - 1) out.push({ kind: "wide", startMs: at });
    else if (i % 4 === 3) out.push({ kind: "wide", startMs: at });
    else out.push({ kind: who, startMs: at });
  });
  return out;
}

function shotAt(list: Shot[], ms: number): { shot: Shot; index: number; endMs: number } {
  let index = 0;
  for (let i = 0; i < list.length; i++) if (list[i]!.startMs <= ms) index = i;
  return { shot: list[index]!, index, endMs: list[index + 1]?.startMs ?? ms + 4000 };
}

// ---------------------------------------------------------------- layers

const Still: React.FC<{ name: string; have: string[]; opacity?: number }> = ({ name, have, opacity = 1 }) =>
  have.includes(name) ? (
    <Img src={staticFile(asset(name))} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity }} />
  ) : null;

const Placeholder: React.FC<{ label: string }> = ({ label }) => (
  <AbsoluteFill style={{ background: "linear-gradient(#1b2340,#3a2b3f)", alignItems: "center", justifyContent: "center" }}>
    <div style={{ color: "#fff8", fontFamily: nunito.fontFamily, fontSize: 60 }}>{label}</div>
  </AbsoluteFill>
);

/** Seeded blink: every 2.6-4.4 s, 5 frames. */
function blinking(frame: number, seed: string): boolean {
  let t = 20;
  let k = 0;
  while (t <= frame) {
    if (frame < t + 5) return true;
    t += 78 + Math.floor(random(`${seed}-${k++}`) * 54);
  }
  return false;
}

const Particles: React.FC<{ kind: (typeof ENV_FX)[Env]["particles"]; frame: number; fps: number }> = ({ kind, frame, fps }) => {
  const n = kind === "rain" ? 70 : kind === "embers" ? 34 : 26;
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: string) => random(`${kind}-${i}-${k}`);
        if (kind === "rain") {
          const speed = 900 + r("s") * 500;
          const y = ((r("y") * 2100 + t * speed) % 2100) - 100;
          const x = r("x") * 1080 - y * 0.12;
          return <div key={i} style={{ position: "absolute", left: x, top: y, width: 2, height: 34 + r("h") * 30, background: "rgba(220,235,255,0.22)", transform: "rotate(7deg)", borderRadius: 2 }} />;
        }
        if (kind === "embers") {
          const life = 3 + r("l") * 3;
          const p = ((t + r("o") * life) % life) / life;
          const x = 300 + r("x") * 520 + Math.sin(t * 2 + i) * 30 * p;
          const y = 1500 - p * 1100;
          const size = 4 + r("z") * 6;
          return <div key={i} style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size, background: "#ffb357", boxShadow: "0 0 10px #ff8a2a", opacity: Math.sin(p * Math.PI) * 0.9 }} />;
        }
        if (kind === "leaves") {
          const speed = 60 + r("s") * 70;
          const y = ((r("y") * 2100 + t * speed) % 2100) - 100;
          const x = r("x") * 1080 + Math.sin(t * 1.3 + i) * 40;
          return <div key={i} style={{ position: "absolute", left: x, top: y, width: 18, height: 10, borderRadius: "60% 0", background: i % 3 ? "#d9772b" : "#b8461f", opacity: 0.75, transform: `rotate(${t * 90 + i * 40}deg)` }} />;
        }
        // dust / specks: slow drifting motes
        const x = (r("x") * 1080 + t * (8 + r("s") * 14)) % 1080;
        const y = (r("y") * 1920 - t * (6 + r("v") * 10) + 1920) % 1920;
        const size = 3 + r("z") * 5;
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size, background: kind === "specks" ? "#ffd9b0" : "#fff3d6", opacity: 0.18 + 0.3 * Math.abs(Math.sin(t * 0.7 + i)) }} />;
      })}
    </AbsoluteFill>
  );
};

const Caption: React.FC<{ line: DLine; ms: number }> = ({ line, ms }) => {
  const pages = pageWords(line, 6);
  const wi = wordIndexAt(line.words, ms);
  const page = pages.find((p) => p.includes(Math.max(0, wi))) ?? pages[0]!;
  return (
    <div style={{ position: "absolute", top: SAFE_ZONE.top + 70, left: 90, right: 90, display: "flex", justifyContent: "center" }}>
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
          maxWidth: 820,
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

export const CozyReel: React.FC<CozyProps> = ({ env, data, have }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = msAt(frame, fps);
  const list = shots(data.lines);
  const { shot, index, endMs } = shotAt(list, ms);
  const fx = ENV_FX[env];

  const p = Math.min(1, (ms - shot.startMs) / Math.max(1500, endMs - shot.startMs));
  const scale = (shot.kind === "wide" ? 1.02 : 1.05) + 0.045 * p;
  const driftX = (index % 2 ? -1 : 1) * 14 * p;

  let layer: React.ReactNode;
  if (shot.kind === "wide") {
    layer = have.includes(`${env}-wide`) ? <Still name={`${env}-wide`} have={have} /> : <Placeholder label={`${env} wide`} />;
  } else {
    const who = shot.kind;
    const speaker = who === "nora" ? "mia" : "leo";
    const talking = mouthAt(data, speaker, frame) > 0.28 || mouthAt(data, speaker, frame - 1) > 0.4;
    const blink = !talking && blinking(frame, `${env}-${who}`);
    const base = `${env}-${who}`;
    layer = have.includes(base) ? (
      <>
        <Still name={base} have={have} />
        {talking ? <Still name={`${base}-open`} have={have} /> : null}
        {blink ? <Still name={`${base}-blink`} have={have} /> : null}
      </>
    ) : (
      <Placeholder label={`${env} ${who}`} />
    );
  }

  const flick = fx.flicker * (0.5 + 0.5 * random(`fl-${Math.floor(frame / 3)}`));
  const li = lineIndexAt(data.lines, ms);
  const line = li >= 0 ? data.lines[li]! : null;
  const fadeOut = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: "#120f18", opacity: fadeOut }}>
      <AbsoluteFill style={{ transform: `translateX(${driftX}px) scale(${scale})` }}>{layer}</AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 75%, rgba(${fx.warm},${flick}) 0%, rgba(0,0,0,0) 65%)`, mixBlendMode: "screen" }} />
      <Particles kind={fx.particles} frame={frame} fps={fps} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.38) 100%)" }} />
      {line ? <Caption line={line} ms={ms} /> : null}
      <Audio src={staticFile(`${DIR}/dialogue.m4a`)} />
    </AbsoluteFill>
  );
};
