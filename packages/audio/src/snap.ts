import type { Silence } from "./silence";
import type { WordTiming } from "./types";

export const SYNC_LIMITS = {
  firstWordMaxMs: 100,
  maxInnerGapMs: 1500,
  maxMidpointsInSilence: 0.05,
  overrunMs: 250,
} as const;

const MIN_WORD_MS = 60;

const insideSilence = (t: number, silences: Silence[]): Silence | undefined =>
  silences.find(([a, b]) => t >= a && t < b);

/** Move word starts that sit inside a silence to the silence end (the real speech onset). endMs never changes. */
export function snapWordStarts(
  words: WordTiming[],
  silences: Silence[],
): { words: WordTiming[]; snapped: number } {
  let snapped = 0;
  let prevEnd = 0;
  const out = words.map((w) => {
    let startMs = w.startMs;
    const s = insideSilence(startMs, silences);
    if (s) {
      const target = Math.min(s[1], w.endMs - MIN_WORD_MS);
      if (target > startMs) {
        startMs = target;
        snapped++;
      }
    }
    startMs = Math.min(Math.max(startMs, prevEnd), w.endMs);
    prevEnd = w.endMs;
    return { ...w, startMs };
  });
  return { words: out, snapped };
}

export function shiftWords(words: WordTiming[], offsetMs: number): WordTiming[] {
  return words.map((w) => ({
    ...w,
    startMs: Math.max(0, w.startMs + offsetMs),
    endMs: Math.max(0, w.endMs + offsetMs),
  }));
}

export interface SyncResult {
  ok: boolean;
  issues: string[];
}

export function validateSync(
  words: WordTiming[],
  opts: { scriptTokenCount: number; audioDurationMs: number; silences: Silence[] },
): SyncResult {
  const issues: string[] = [];
  if (words.length !== opts.scriptTokenCount) {
    issues.push(`word count ${words.length} != script token count ${opts.scriptTokenCount}`);
  }
  if (words.length === 0) return { ok: false, issues: [...issues, "empty word list"] };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.endMs < w.startMs) issues.push(`word ${i} ends before it starts`);
    if (i > 0) {
      const p = words[i - 1];
      if (w.startMs < p.startMs || w.startMs < p.endMs) {
        issues.push(`word ${i} ("${w.text}") overlaps or precedes previous word`);
      } else if (w.startMs - p.endMs > SYNC_LIMITS.maxInnerGapMs && !/[.?!:–—-]$/.test(p.text)) {
        issues.push(`gap of ${w.startMs - p.endMs}ms before word ${i} ("${w.text}")`);
      }
    }
  }
  const last = words[words.length - 1];
  if (last.endMs > opts.audioDurationMs + SYNC_LIMITS.overrunMs) {
    issues.push(`last word ends at ${last.endMs}ms, past audio ${opts.audioDurationMs}ms`);
  }
  if (words[0].startMs > SYNC_LIMITS.firstWordMaxMs) {
    issues.push(`first word starts at ${words[0].startMs}ms (> ${SYNC_LIMITS.firstWordMaxMs}ms)`);
  }
  const inSil = words.filter((w) => insideSilence((w.startMs + w.endMs) / 2, opts.silences)).length;
  if (inSil / words.length > SYNC_LIMITS.maxMidpointsInSilence) {
    issues.push(`${inSil}/${words.length} word midpoints fall inside silence`);
  }
  return { ok: issues.length === 0, issues };
}
