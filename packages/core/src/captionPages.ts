import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import { CAPTION_BOX, SAFE_ZONE, TYPE } from "./tokens";

export type CaptionToken = { text: string; fromMs: number; toMs: number };
export type CaptionPage = {
  text: string;
  startMs: number;
  durationMs: number;
  fontSize: number;
  tokens: CaptionToken[];
};

const norm = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Restore punctuation/casing from script tokens onto edge-tts words when they line up 1:1. */
export function restoreDisplayWords(
  scriptTokens: string[],
  words: { text: string }[],
): { texts: string[]; warning: boolean } {
  const edge = words.map((w) => w.text);
  if (scriptTokens.length !== words.length) return { texts: edge, warning: true };
  const ok = scriptTokens.every((t, i) => norm(t) === norm(edge[i]));
  if (!ok) return { texts: edge, warning: true };
  return { texts: scriptTokens, warning: false };
}

const CHAR_W = 0.62;

export function fitFontSize(text: string): number {
  const longest = Math.max(1, ...text.trim().split("\n").map((l) => l.length));
  const fit = Math.floor(CAPTION_BOX.maxWidth / (longest * CHAR_W));
  return Math.max(TYPE.captionMin, Math.min(TYPE.captionMax, fit));
}

export function captionBlockRect(fontSize: number, lines: number) {
  const width = CAPTION_BOX.maxWidth;
  const height = fontSize * TYPE.captionLineHeight * lines;
  return {
    left: CAPTION_BOX.centerX - width / 2,
    right: CAPTION_BOX.centerX + width / 2,
    top: CAPTION_BOX.centerY - height / 2,
    bottom: CAPTION_BOX.centerY + height / 2,
  };
}

export function rectWithinSafeZone(r: { left: number; right: number; top: number; bottom: number }): boolean {
  return (
    r.top >= SAFE_ZONE.top &&
    r.bottom <= 1920 - SAFE_ZONE.bottom &&
    r.left >= SAFE_ZONE.left &&
    r.right <= 1080 - SAFE_ZONE.right
  );
}

/** True when a caption block stays inside the upper-third caption band. */
export function rectWithinCaptionBand(r: { top: number; bottom: number }): boolean {
  return r.top >= CAPTION_BOX.top && r.bottom <= CAPTION_BOX.bottom;
}

export function buildCaptionPages(
  captions: Caption[],
  opts: { combineMs?: number; maxWords?: number } = {},
): CaptionPage[] {
  const { combineMs = 600, maxWords = 3 } = opts;
  const { pages } = createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: combineMs });
  const out: CaptionPage[] = [];
  for (const page of pages) {
    for (let i = 0; i < page.tokens.length; i += maxWords) {
      const toks = page.tokens.slice(i, i + maxWords);
      const startMs = i === 0 ? page.startMs : toks[0].fromMs;
      const isLast = i + maxWords >= page.tokens.length;
      const endMs = isLast ? page.startMs + page.durationMs : toks[toks.length - 1].toMs;
      const text = toks.map((t) => t.text).join("");
      out.push({
        text,
        startMs,
        durationMs: Math.max(1, endMs - startMs),
        fontSize: fitFontSize(text.trim()),
        tokens: toks.map((t) => ({ text: t.text, fromMs: t.fromMs, toMs: t.toMs })),
      });
    }
  }
  return out;
}
