/**
 * QA checks that judge the props (captions, beats, overflow), the fixed neon palette (D-04) and
 * the run record. The contrast frame pass also samples the rendered MP4.
 */
import {
  BeatSpecSchema,
  CAPTION_BOX,
  NEON,
  beatSpans,
  contrastRatio,
  countWords,
  splitBeats,
  type RunRecord,
  type VideoProps,
} from "@pe/core";
import { grayHex, grayStats, sampleGrayFrames } from "../frames";
import { QA_THRESHOLDS as T } from "../thresholds";
import type { CheckResult } from "./media";

const r = (id: string, problems: string[], ok: string): CheckResult =>
  problems.length ? { id, passed: false, detail: problems.join("; ") } : { id, passed: true, detail: ok };
const clip = (s: string, n = 48) => (s.length > n ? `${s.slice(0, n - 1)}...` : s);

/** 5. Caption count and sync: pages exist, tokens match the script words, 1-3 tokens a page, ends in time. */
export async function checkCaptions(input: { props: VideoProps; videoDurationMs?: number }): Promise<CheckResult> {
  const { props } = input;
  const pages = props.captionPages ?? [];
  const captions = props.captions ?? [];
  const problems: string[] = [];
  if (pages.length === 0) problems.push("no caption pages");
  const pageTokens = pages.reduce((n, p) => n + p.tokens.length, 0);
  if (pages.length && pageTokens !== captions.length) {
    problems.push(`caption pages hold ${pageTokens} tokens but the script has ${captions.length} words`);
  }
  pages.forEach((p, i) => {
    if (p.tokens.length === 0 || p.tokens.length > T.maxTokensPerPage) {
      problems.push(`page ${i} has ${p.tokens.length} tokens (1-${T.maxTokensPerPage})`);
    }
  });
  const lastEnd = Math.round(Math.max(0, ...captions.map((c) => c.endMs)));
  const videoMs = input.videoDurationMs ?? props.audioDurationMs + props.tailMs;
  if (lastEnd > videoMs) problems.push(`last caption ends at ${lastEnd} ms, after the video (${Math.round(videoMs)} ms)`);
  return r("captions", problems, `${pages.length} pages, ${captions.length} tokens, last ends ${lastEnd} ms`);
}

/**
 * 6. Beats (D-02): neon props only, one beat per visual unit, known types, every span in
 * (0, maxBeatMs]. Details name the beat index, its text and its duration.
 */
export async function checkBeats(input: { props: VideoProps }): Promise<CheckResult> {
  const { props } = input;
  const beats = props.beats;
  if (!beats || beats.length === 0) {
    return { id: "beats", passed: false, detail: "props carry no beats (dry-run videos must be neon beat videos)" };
  }
  const problems: string[] = [];
  const words = beats.reduce((n, b) => n + countWords(b.text), 0);
  const captions = props.captions?.length ?? 0;
  if (words !== captions) problems.push(`beats cover ${words} words but the narration has ${captions} (a sentence has no beat)`);
  beats.forEach((b, i) => {
    const units = splitBeats(b.text);
    if (units.length > 1) problems.push(`beat ${i} "${clip(b.text)}" holds ${units.length} units`);
    if (!BeatSpecSchema.safeParse(b.visual).success) {
      const type = (b.visual as { type?: unknown } | undefined)?.type;
      problems.push(`beat ${i} "${clip(b.text)}" has an invalid visual (type ${String(type)})`);
    }
  });
  const spans = beatSpans(beats, props.audioDurationMs);
  let longest = 0;
  spans.forEach((s, i) => {
    const ms = Math.round(s.toMs - s.fromMs);
    longest = Math.max(longest, ms);
    if (ms <= 0 || ms > T.maxBeatMs) {
      problems.push(`beat ${i} "${clip(beats[i]!.text)}" lasts ${ms} ms (must be 1-${T.maxBeatMs} ms)`);
    }
  });
  return r("beats", problems, `${beats.length} beats, longest ${longest} ms`);
}

/** Heuristic page width (RESEARCH A2): longest line chars x fontSize x 0.62 x 1.12. */
export function heuristicWidth(text: string, fontSize: number): number {
  const longest = Math.max(0, ...text.split("\n").map((l) => l.length));
  return longest * fontSize * T.heuristicCharW * T.heuristicMargin;
}

/** 7. Caption overflow: Chrome-measured widths when present, else the 12% margin heuristic. */
export async function checkOverflow(input: { props: VideoProps }): Promise<CheckResult> {
  const m = input.props.captionMeasure;
  const max = CAPTION_BOX.maxWidth;
  if (m) {
    const problems = m.overflowPages.map(
      (i) => `page ${i} "${clip(input.props.captionPages[i]?.text?.trim() ?? "?")}" wider than ${max} px (${m.method})`,
    );
    return r("overflow", problems, `${m.method}: widest page ${m.widestPageIndex} at ${m.maxWidthPx} px <= ${max} px`);
  }
  const widths = (input.props.captionPages ?? []).map((p) => heuristicWidth(p.text.trim(), p.fontSize));
  const problems = widths.flatMap((w, i) =>
    w > max ? [`page ${i} "${clip(input.props.captionPages[i]!.text.trim())}" about ${Math.round(w)} px > ${max} px (heuristic)`] : [],
  );
  return r("overflow", problems, `heuristic (no Chrome measurement): widest about ${Math.round(Math.max(0, ...widths))} px`);
}

export type CaptionTokens = {
  captionText: string;
  captionDim: string;
  bg: { center: string; captionBand: string };
};

/** 8a. Token pass (pure): the fixed neon caption colours against the neon background (D-04). */
export async function checkContrastTokens(tokens: CaptionTokens = NEON): Promise<CheckResult> {
  const text = contrastRatio(tokens.captionText, tokens.bg.center);
  const dim = contrastRatio(tokens.captionDim, tokens.bg.captionBand);
  const problems: string[] = [];
  if (text < T.minTextContrast) problems.push(`captionText vs bg.center ${text.toFixed(2)} < ${T.minTextContrast}`);
  if (dim < T.minDimContrast) problems.push(`captionDim vs bg.captionBand ${dim.toFixed(2)} < ${T.minDimContrast}`);
  return r("contrast", problems, `tokens: text ${text.toFixed(2)}, dim ${dim.toFixed(2)}`);
}

/**
 * 8b. Frame pass: every 2 s, the caption band's median luminance against NEON.captionText and
 * NEON.captionDim. Fails when more than 5% of samples are below either minimum.
 */
export async function checkContrastFrames(input: { videoPath: string; tokens?: CaptionTokens }): Promise<CheckResult> {
  const tokens = input.tokens ?? NEON;
  const crop = { w: T.width, h: CAPTION_BOX.bottom - CAPTION_BOX.top, x: 0, y: CAPTION_BOX.top };
  const frames = await sampleGrayFrames(input.videoPath, T.frameSampleEverySec, crop);
  if (frames.length === 0) return { id: "contrast", passed: false, detail: "no frames sampled" };
  let low = 0;
  let worstText = Number.POSITIVE_INFINITY;
  let worstDim = Number.POSITIVE_INFINITY;
  const lowAt: string[] = [];
  frames.forEach((f, i) => {
    const bg = grayHex(grayStats(f).median);
    const text = contrastRatio(tokens.captionText, bg);
    const dim = contrastRatio(tokens.captionDim, bg);
    worstText = Math.min(worstText, text);
    worstDim = Math.min(worstDim, dim);
    if (text < T.minFrameContrast || dim < T.minDimContrast) {
      low++;
      lowAt.push(`${i * T.frameSampleEverySec}s`);
    }
  });
  const frac = low / frames.length;
  const summary = `${frames.length} frames, worst text ${worstText.toFixed(2)}, worst dim ${worstDim.toFixed(2)}`;
  if (frac > T.maxLowContrastFrac) {
    return {
      id: "contrast",
      passed: false,
      detail: `${low}/${frames.length} sampled frames below contrast minimum (${lowAt.slice(0, 6).join(", ")}); ${summary}`,
    };
  }
  return { id: "contrast", passed: true, detail: `frames: ${summary}, ${low} low` };
}

/** 8. Contrast: the token pass and, when a video is given, the frame pass. */
export async function checkContrast(input: { videoPath?: string; tokens?: CaptionTokens }): Promise<CheckResult> {
  const tok = await checkContrastTokens(input.tokens);
  if (!input.videoPath) return tok;
  const fr = await checkContrastFrames({ videoPath: input.videoPath, tokens: input.tokens });
  return { id: "contrast", passed: tok.passed && fr.passed, detail: `${tok.detail}; ${fr.detail}` };
}

/** 10. Run integrity (D-07): a voice is recorded, and an edge voice logs what it fell back from. */
export async function checkIntegrity(input: {
  run: Partial<Pick<RunRecord, "voice" | "provider" | "fallbackFrom">>;
}): Promise<CheckResult> {
  const { voice, provider, fallbackFrom } = input.run;
  const problems: string[] = [];
  if (!voice || voice === "none") problems.push(`voice not recorded (${voice ?? "missing"})`);
  if (provider === "edge" && !fallbackFrom) problems.push("edge voice used but the fallback is not logged (fallbackFrom missing)");
  return r("integrity", problems, `voice ${voice} via ${provider}${fallbackFrom ? ` (fallback from ${fallbackFrom})` : ""}`);
}
