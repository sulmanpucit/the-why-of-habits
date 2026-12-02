import { describe, it, expect } from "vitest";
import { ticksToMs, edgeWordsToTimings, validateTimings } from "../src/timing";
import type { TtsProvider, TtsResult } from "../src/types";

describe("timing", () => {
  it("converts 100ns ticks to ms", () => {
    expect(ticksToMs(10_000)).toBe(1);
  });

  it("maps edge WordBoundary events to WordTiming[]", () => {
    expect(
      edgeWordsToTimings([{ text: "Why", offsetTicks: 500000, durationTicks: 2000000 }]),
    ).toEqual([{ text: "Why", startMs: 50, endMs: 250 }]);
  });

  it("passes for monotonic in-bounds timings", () => {
    const words = [
      { text: "a", startMs: 0, endMs: 100 },
      { text: "b", startMs: 100, endMs: 300 },
    ];
    expect(() => validateTimings(words, 300)).not.toThrow();
  });

  it("throws on non-monotonic startMs", () => {
    const words = [
      { text: "a", startMs: 200, endMs: 300 },
      { text: "b", startMs: 100, endMs: 400 },
    ];
    expect(() => validateTimings(words, 1000)).toThrow();
  });

  it("throws when last endMs exceeds audio duration + 250", () => {
    const words = [{ text: "a", startMs: 0, endMs: 1300 }];
    expect(() => validateTimings(words, 1000)).toThrow();
  });

  it("throws on empty list", () => {
    expect(() => validateTimings([], 1000)).toThrow();
  });

  it("TtsProvider contract is satisfiable by a fake", async () => {
    const fake: TtsProvider = {
      name: "fake",
      async synthesize({ voice, rate, outDir }): Promise<TtsResult> {
        return {
          audioPath: `${outDir}/narration.mp3`,
          wordsPath: `${outDir}/words.json`,
          audioDurationMs: 100,
          words: [{ text: "hi", startMs: 0, endMs: 100 }],
          provider: "fake",
          voice,
          rate,
        };
      },
    };
    const r = await fake.synthesize({ text: "hi", voice: "v", rate: "+8%", outDir: "/tmp" });
    expect(r.provider).toBe("fake");
  });
});

import { readFileSync } from "node:fs";
import { falCharsToTimings, type FalTimestampChunk } from "../src/timing";

const chunk = (s: string, starts: number[], ends: number[]): FalTimestampChunk => ({
  characters: [...s],
  character_start_times_seconds: starts,
  character_end_times_seconds: ends,
});

describe("falCharsToTimings", () => {
  it("maps a single chunk to words (ms, rounded)", () => {
    const c = chunk(
      "Why do",
      [0.0, 0.053, 0.107, 0.16, 0.213, 0.267],
      [0.053, 0.107, 0.16, 0.213, 0.267, 0.32],
    );
    expect(falCharsToTimings([c])).toEqual([
      { text: "Why", startMs: 0, endMs: 160 },
      { text: "do", startMs: 213, endMs: 320 },
    ]);
  });

  it("joins a word split across chunks and ignores whitespace runs", () => {
    const a = chunk(" \nso", [0, 0.01, 0.02, 0.05], [0.01, 0.02, 0.05, 0.08]);
    const b = chunk("me  people\n", [0.08, 0.1, 0.12, 0.13, 0.14, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45], [0.1, 0.12, 0.13, 0.14, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5]);
    expect(falCharsToTimings([a, b])).toEqual([
      { text: "some", startMs: 20, endMs: 120 },
      { text: "people", startMs: 140, endMs: 450 },
    ]);
  });

  it("handles the trimmed real fal fixture", () => {
    const chunks = JSON.parse(
      readFileSync(new URL("./fixtures/fal-timestamps.json", import.meta.url), "utf8"),
    ) as FalTimestampChunk[];
    const words = falCharsToTimings(chunks);
    expect(words.map((w) => w.text).slice(0, 4)).toEqual(["Why", "do", "some", "people"]);
    expect(words.every((w) => w.text.trim() === w.text && w.text.length > 0)).toBe(true);
    expect(() => validateTimings(words, words[words.length - 1].endMs)).not.toThrow();
  });

  it("throws on mismatched array lengths", () => {
    expect(() => falCharsToTimings([chunk("ab", [0], [0.1, 0.2])])).toThrow();
  });
});
