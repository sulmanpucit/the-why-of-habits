/**
 * Conversation-format prototypes (quick 261222-ugl): dialogue data, timing lookups and
 * font-measured text layout. Everything here is a pure function of dialogue.json and the frame.
 */
import { measureText } from "@remotion/layout-utils";
import { staticFile } from "remotion";
import { baloo, STICKER_FONT } from "./sticker/fonts";

export type Speaker = "mia" | "leo";
export type CardColor = "lime" | "pink" | "blue" | "orange";

export interface DWord {
  /** Spoken token as edge-tts reports it (no punctuation). */
  text: string;
  /** Token as written in the script, punctuation included. */
  display: string;
  startMs: number;
  endMs: number;
}

export interface DLine {
  speaker: Speaker;
  text: string;
  card?: { kicker: string; label: string; color: CardColor };
  startMs: number;
  endMs: number;
  words: DWord[];
}

export interface Dialogue {
  title: string;
  fps: number;
  durationMs: number;
  sources: string[];
  lines: DLine[];
  envelopes: Record<Speaker, number[]>;
}

export const AUDIO_SRC = "proto/ghosting/dialogue.m4a";
export const DATA_SRC = "proto/ghosting/dialogue.json";
/** Hold after the last word so the loop lands before the cut. */
export const END_HOLD_MS = 1100;

export const FALLBACK: Dialogue = {
  title: "Why do people ghost instead of saying goodbye?",
  fps: 30,
  durationMs: 3000,
  sources: [],
  lines: [
    {
      speaker: "mia",
      text: "Why do people ghost?",
      startMs: 300,
      endMs: 2000,
      words: ["Why", "do", "people", "ghost?"].map((w, i) => ({
        text: w,
        display: w,
        startMs: 300 + i * 400,
        endMs: 650 + i * 400,
      })),
    },
  ],
  envelopes: { mia: [], leo: [] },
};

/** Loads dialogue.json and attaches the written (punctuated) form of every spoken word. */
export async function loadDialogue(src: string = DATA_SRC): Promise<Dialogue> {
  try {
    const res = await fetch(staticFile(src));
    if (!res.ok) return FALLBACK;
    const d = (await res.json()) as Dialogue;
    for (const line of d.lines) {
      const tokens = line.text.split(/\s+/).filter(Boolean);
      const aligned = tokens.length === line.words.length;
      line.words = line.words.map((w, i) => ({ ...w, display: aligned ? tokens[i]! : w.text }));
    }
    return d;
  } catch {
    return FALLBACK;
  }
}

// ---------------------------------------------------------------- time lookups

export const msAt = (frame: number, fps: number) => (frame / fps) * 1000;
export const frameAt = (ms: number, fps: number) => Math.round((ms / 1000) * fps);

/** Index of the line on screen at `ms` (holds through gaps; -1 before the first line). */
export function lineIndexAt(lines: { startMs: number }[], ms: number, leadMs = 120): number {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i]!.startMs - leadMs <= ms) idx = i;
  return idx;
}

/** Index of the last word whose start has passed (-1 before the first word). */
export function wordIndexAt(words: { startMs: number }[], ms: number): number {
  let idx = -1;
  for (let i = 0; i < words.length; i++) if (words[i]!.startMs <= ms) idx = i;
  return idx;
}

/** Mouth openness 0..1 for a speaker at a frame, smoothed over the previous frame. */
export function mouthAt(d: Dialogue, who: Speaker, frame: number): number {
  const e = d.envelopes[who] ?? [];
  const a = e[frame] ?? 0;
  const b = e[frame - 1] ?? 0;
  const v = Math.max(a, b * 0.7);
  return Math.min(1, Math.pow(v, 0.8) * 1.15);
}

export function speakerAt(lines: DLine[], ms: number): Speaker | null {
  const l = lines.find((x) => ms >= x.startMs && ms <= x.endMs);
  return l ? l.speaker : null;
}

// ---------------------------------------------------------------- text layout

export interface Font {
  fontSize: number;
  fontWeight: number;
}

const width = (text: string, f: Font) =>
  measureText({
    text,
    fontFamily: STICKER_FONT,
    fontSize: f.fontSize,
    fontWeight: f.fontWeight,
    validateFontIsLoaded: true,
    additionalStyles: { whiteSpace: "pre" },
  }).width;

/** Greedy word wrap with real font metrics. Returns rows of word indices and the widest row. */
export function wrap(words: string[], f: Font, maxWidth: number): { rows: number[][]; widest: number } {
  const space = width(" ", f);
  const rows: number[][] = [];
  let row: number[] = [];
  let rowW = 0;
  let widest = 0;
  words.forEach((w, i) => {
    const ww = width(w, f);
    const next = row.length ? rowW + space + ww : ww;
    if (row.length && next > maxWidth) {
      rows.push(row);
      widest = Math.max(widest, rowW);
      row = [i];
      rowW = ww;
    } else {
      row.push(i);
      rowW = next;
    }
  });
  if (row.length) {
    rows.push(row);
    widest = Math.max(widest, rowW);
  }
  return { rows, widest };
}

export const textWidth = width;

export async function fontsReady(): Promise<boolean> {
  try {
    await baloo.waitUntilDone();
    return true;
  } catch {
    return false;
  }
}

/** Splits a line into short pages: sentence boundaries first, then halves of long sentences. */
export function pageWords(line: DLine, maxWords = 8): number[][] {
  const pages: number[][] = [];
  let cur: number[] = [];
  line.words.forEach((w, i) => {
    cur.push(i);
    if (/[.?!]$|\.\.\.$/.test(w.display)) {
      pages.push(cur);
      cur = [];
    }
  });
  if (cur.length) pages.push(cur);
  const out: number[][] = [];
  for (const p of pages) {
    if (p.length <= maxWords) out.push(p);
    else {
      const half = Math.ceil(p.length / 2);
      out.push(p.slice(0, half), p.slice(half));
    }
  }
  // Fold a lone short page (e.g. "Growth beliefs?") into its neighbour when both fit.
  const merged: number[][] = [];
  for (const p of out) {
    const prev = merged[merged.length - 1];
    if (prev && prev.length + p.length <= Math.min(maxWords, 6)) merged[merged.length - 1] = [...prev, ...p];
    else merged.push(p);
  }
  return merged;
}
