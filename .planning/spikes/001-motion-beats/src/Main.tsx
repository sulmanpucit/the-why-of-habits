import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  interpolate,
  registerRoot,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { THEMES, type Theme } from "./themes";
import { LUCIDE_DRAW_CSS, ThemeCtx, useT } from "./prims";
import { BEATS } from "./beats";

type Page = { startMs: number; durationMs: number; fontSize: number; tokens: { text: string; fromMs: number; toMs: number }[] };
type Props = { theme: Theme["id"]; audioDurationMs: number; captionPages: Page[] };

const OVER = 10; // frames a beat overlaps the next one (transition window)

const Background: React.FC = () => {
  const t = useT();
  const f = useCurrentFrame();
  if (t.id === "paper") {
    return (
      <AbsoluteFill style={{ background: t.bgs[0] }}>
        <svg width="1080" height="1920" style={{ position: "absolute", opacity: 0.22, mixBlendMode: "multiply" }}>
          <filter id="grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} />
            <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0 0.33  0 0 0 0.55 0" />
          </filter>
          <rect width="1080" height="1920" filter="url(#grain)" />
        </svg>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, transparent 55%, rgba(80,60,30,0.16) 100%)" }} />
      </AbsoluteFill>
    );
  }
  if (t.id === "neon") {
    const drift = (f * 0.6) % 90;
    return (
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, #1A2456 0%, #0A0F24 65%, #05081A 100%)" }}>
        <svg width="1080" height="1920" style={{ position: "absolute", opacity: 0.18 }}>
          {Array.from({ length: 14 }).map((_, i) => (
            <line key={`v${i}`} x1={i * 90} y1={0} x2={i * 90} y2={1920} stroke="#7FE7FF" strokeWidth={1} />
          ))}
          {Array.from({ length: 24 }).map((_, i) => (
            <line key={`h${i}`} x1={0} y1={i * 90 - drift} x2={1080} y2={i * 90 - drift} stroke="#7FE7FF" strokeWidth={1} />
          ))}
        </svg>
      </AbsoluteFill>
    );
  }
  return null; // bold: each beat paints its own colour
};

const BeatFrame: React.FC<{ index: number; dur: number; children: React.ReactNode }> = ({ index, dur, children }) => {
  const t = useT();
  const f = useCurrentFrame();
  const total = dur + OVER;
  const kb = interpolate(f, [0, total], [1, 1.06]);
  const drift = interpolate(f, [0, total], [0, index % 2 ? -18 : 18]);
  const exit = t.id === "bold" ? 1 : interpolate(f, [dur, dur + OVER], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enter = t.id === "bold" ? 1 : interpolate(f, [0, OVER], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const reveal =
    index === 0 ? 150 : interpolate(f, [0, OVER + 2], [0, 150], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const slideIn = t.id === "paper" ? interpolate(f, [0, OVER], [50, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }) : 0;
  const zoomIn = t.id === "neon" ? interpolate(f, [0, OVER], [0.92, 1], { extrapolateRight: "clamp" }) : 1;
  return (
    <AbsoluteFill style={t.id === "bold" ? { background: t.bgs[index % t.bgs.length], clipPath: `circle(${reveal}% at 50% 58%)` } : undefined}>
      <div
        style={{
          position: "absolute",
          left: 60,
          top: 640,
          width: 960,
          height: 960,
          opacity: Math.min(enter, exit),
          transform: `translate(${slideIn + drift}px, 0) scale(${kb * zoomIn})`,
          filter: t.glow,
        }}
      >
        <svg viewBox="0 0 1000 1000" width={960} height={960} style={{ overflow: "visible" }}>
          {children}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

const Captions: React.FC<{ pages: Page[] }> = ({ pages }) => {
  const t = useT();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const page = pages.find((p) => p.startMs <= ms && ms < p.startMs + p.durationMs);
  if (!page) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 90,
        width: 840,
        top: 420,
        transform: "translateY(-50%)",
        textAlign: "center",
        whiteSpace: "pre",
        fontFamily: t.captionFont,
        fontWeight: t.captionWeight,
        fontSize: page.fontSize,
        lineHeight: 1.1,
        color: t.captionDim,
        textShadow: t.captionShadow,
      }}
    >
      {page.tokens.map((tk, i) => {
        const active = tk.fromMs <= ms && ms < tk.toMs;
        const pop = spring({ frame: frame - Math.round((tk.fromMs / 1000) * fps), fps, config: { damping: 12 } });
        return (
          <span
            key={`${page.startMs}-${i}`}
            style={{
              display: "inline-block",
              color: active ? t.captionText : t.captionDim,
              transform: `scale(${active ? interpolate(pop, [0, 1], [1, 1.07]) : 1})`,
            }}
          >
            {tk.text}
          </span>
        );
      })}
    </div>
  );
};

export const Main: React.FC<Props> = ({ theme, captionPages }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const t = THEMES[theme];
  const starts = BEATS.map((b) => Math.round((b.startMs / 1000) * fps));
  return (
    <ThemeCtx.Provider value={t}>
      <AbsoluteFill style={{ background: t.bgs[0] }}>
        <style>{LUCIDE_DRAW_CSS}</style>
        <Audio src={staticFile("narration.mp3")} />
        <Background />
        {BEATS.map((b, i) => {
          const end = i + 1 < BEATS.length ? starts[i + 1] : durationInFrames;
          const dur = end - starts[i];
          const C = b.C;
          return (
            <Sequence key={b.id} from={starts[i]} durationInFrames={dur + OVER} layout="none">
              <BeatFrame index={i} dur={dur}>
                <C {...(b.props ?? {})} />
              </BeatFrame>
            </Sequence>
          );
        })}
        <Captions pages={captionPages} />
      </AbsoluteFill>
    </ThemeCtx.Provider>
  );
};

const Root: React.FC = () => (
  <>
    {(["bold", "paper", "neon"] as const).map((id) => (
      <Composition
        key={id}
        id={`style-${id}`}
        component={Main as React.FC<any>}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={90}
        defaultProps={{ theme: id, audioDurationMs: 3000, captionPages: [] }}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.ceil((((props as Props).audioDurationMs + 600) / 1000) * 30),
          props: { ...(props as Props), theme: id },
        })}
      />
    ))}
  </>
);

registerRoot(Root);
