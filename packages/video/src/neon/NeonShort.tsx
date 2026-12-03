import React from "react";
import { AbsoluteFill, Audio, random, Sequence, staticFile, useVideoConfig } from "remotion";
import { beatSpans, NEON, NEON_ACCENTS, type VideoProps } from "@pe/core";
import { Captions } from "../Captions";
import { NEON_FONT } from "../fonts";
import { BEAT_COMPONENTS } from "../beats";
import { Background } from "./Background";
import { BeatFrame } from "./BeatFrame";
import { HOOK_LEAD, OVER, PREROLL } from "./layout";
import { LUCIDE_DRAW_CSS, type BeatProps } from "./prims";

/** The video's main neon accent; a non-neon (legacy) accent falls back to NEON.accent. */
export const neonAccents = (accent: string): [string, string] => {
  const main = NEON_ACCENTS.find((a) => a.toLowerCase() === accent.toLowerCase()) ?? NEON.accent;
  const other = NEON_ACCENTS.find((a) => a !== main) ?? NEON.accent2;
  return [main, other];
};

/**
 * Neon composition body (D-01..D-04 revised): background, one word-timed vector beat per visual
 * unit (overlapping Sequences cross-fade over OVER frames), upper-third captions, narration.
 * No hook title or callout overlay: the beats carry their own numbers and labels.
 */
export const NeonShort: React.FC<VideoProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const beats = props.beats ?? [];
  const spans = beatSpans(beats, props.audioDurationMs);
  const starts = spans.map((s, i) => (i === 0 ? 0 : Math.round((s.fromMs / 1000) * fps)));
  const [main, other] = neonAccents(props.accent);
  const layout = props.layout ?? "center-hero";

  return (
    <AbsoluteFill style={{ background: NEON.bg.mid }}>
      <style>{LUCIDE_DRAW_CSS}</style>
      <Audio src={staticFile(props.audioFile)} />
      <Background />
      {beats.map((beat, i) => {
        const last = i + 1 === beats.length;
        const from = i === 0 ? -PREROLL : starts[i]!;
        const end = last ? durationInFrames : Math.max(starts[i + 1]!, from + 1);
        const dur = end - from;
        // Seeded: which neon accent leads this beat (mostly the video's accent).
        const swap = random(`${props.seed}:${i}:accent`) < 0.25;
        const C = BEAT_COMPONENTS[beat.visual.type] as React.FC<BeatProps> | undefined;
        if (!C) return null;
        return (
          <Sequence key={beat.id} from={from} durationInFrames={last ? dur : dur + OVER} layout="none">
            <BeatFrame index={i} dur={dur} seed={props.seed} layout={layout} last={last}>
              {/* Beat 0's drawing runs HOOK_LEAD frames ahead so frame 0 shows the finished hook visual. */}
              <Sequence from={i === 0 ? -HOOK_LEAD : 0} layout="none">
                <C
                  spec={beat.visual}
                  seed={props.seed}
                  index={i}
                  durationInFrames={i === 0 ? dur + HOOK_LEAD : dur}
                  accent={swap ? other : main}
                  accent2={swap ? main : other}
                />
              </Sequence>
            </BeatFrame>
          </Sequence>
        );
      })}
      <Captions
        captionPages={props.captionPages}
        fontFamily={NEON_FONT}
        fontWeight={700}
        textColor={NEON.captionText}
        dimColor={NEON.captionDim}
        textShadow={NEON.captionGlow}
      />
    </AbsoluteFill>
  );
};
