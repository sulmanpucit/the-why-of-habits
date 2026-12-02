import type { WordTiming } from "./types";

export interface EdgeWordBoundary {
  text: string;
  offsetTicks: number;
  durationTicks: number;
}

/** edge-tts WordBoundary offsets/durations are 100ns ticks; 10,000 ticks = 1 ms. */
export const ticksToMs = (ticks: number): number => ticks / 10_000;

export function edgeWordsToTimings(raw: EdgeWordBoundary[]): WordTiming[] {
  return raw.map((w) => {
    const startMs = ticksToMs(w.offsetTicks);
    return { text: w.text, startMs, endMs: startMs + ticksToMs(w.durationTicks) };
  });
}

export interface FalTimestampChunk {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/**
 * fal/ElevenLabs returns character-level timestamps split into chunks whose
 * boundaries may fall mid-word. Flatten, then split on whitespace into words.
 */
export function falCharsToTimings(chunks: FalTimestampChunk[]): WordTiming[] {
  const words: WordTiming[] = [];
  let text = "";
  let start = 0;
  let end = 0;
  const flush = () => {
    if (text) words.push({ text, startMs: Math.round(start * 1000), endMs: Math.round(end * 1000) });
    text = "";
  };
  for (const [ci, c] of chunks.entries()) {
    const n = c.characters.length;
    if (c.character_start_times_seconds.length !== n || c.character_end_times_seconds.length !== n) {
      throw new Error(`falCharsToTimings: chunk ${ci} has mismatched characters/start/end lengths`);
    }
    for (let i = 0; i < n; i++) {
      const ch = c.characters[i];
      if (/\s/.test(ch)) {
        flush();
        continue;
      }
      if (!text) start = c.character_start_times_seconds[i];
      text += ch;
      end = c.character_end_times_seconds[i];
    }
  }
  flush();
  return words;
}

/** Throws if timings are empty, non-monotonic, inverted, or run past the audio (+250ms slack). */
export function validateTimings(words: WordTiming[], audioDurationMs: number): void {
  if (words.length === 0) throw new Error("validateTimings: empty word list");
  let prevStart = -Infinity;
  for (const [i, w] of words.entries()) {
    if (w.startMs < prevStart) {
      throw new Error(`validateTimings: non-monotonic startMs at index ${i} (${w.startMs} < ${prevStart})`);
    }
    if (w.endMs < w.startMs) {
      throw new Error(`validateTimings: endMs < startMs at index ${i}`);
    }
    prevStart = w.startMs;
  }
  const last = words[words.length - 1];
  if (last.endMs > audioDurationMs + 250) {
    throw new Error(
      `validateTimings: last endMs ${last.endMs} exceeds audio duration ${audioDurationMs} + 250`,
    );
  }
}
