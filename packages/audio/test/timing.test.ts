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
