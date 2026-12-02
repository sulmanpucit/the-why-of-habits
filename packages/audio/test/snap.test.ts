import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSilencedetect, trimLeadingSilence, type Silence } from "../src/silence";
import { shiftWords, snapWordStarts, validateSync } from "../src/snap";
import type { WordTiming } from "../src/types";

const root = path.resolve(__dirname, "../../..");
const words: WordTiming[] = JSON.parse(readFileSync(path.join(root, "fixtures/short45/words.json"), "utf8")).words;
const { audioDurationMs, silences } = JSON.parse(
  readFileSync(path.join(__dirname, "fixtures/short45-silences.json"), "utf8"),
) as { audioDurationMs: number; silences: Silence[] };
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

const inSil = (ws: WordTiming[]) =>
  ws.filter((w) => silences.some(([a, b]) => (w.startMs + w.endMs) / 2 >= a && (w.startMs + w.endMs) / 2 < b)).length;

describe("parseSilencedetect", () => {
  it("parses start/end pairs into ms", () => {
    const err = `[silencedetect @ 0x1] silence_start: 3.496
[silencedetect @ 0x1] silence_end: 4.041 | silence_duration: 0.545
[silencedetect @ 0x1] silence_start: 5.236
[silencedetect @ 0x1] silence_end: 5.665 | silence_duration: 0.429`;
    expect(parseSilencedetect(err)).toEqual([
      [3496, 4041],
      [5236, 5665],
    ]);
  });
  it("closes a trailing start at the audio duration", () => {
    expect(parseSilencedetect("silence_start: 9.5", 10_000)).toEqual([[9500, 10_000]]);
  });
});

describe("snapWordStarts", () => {
  it("snaps a start inside a silence to the silence end, leaves endMs", () => {
    const r = snapWordStarts(
      [
        { text: "a", startMs: 0, endMs: 100 },
        { text: "b", startMs: 500, endMs: 1200 },
        { text: "c", startMs: 1300, endMs: 1500 },
      ],
      [[200, 900]],
    );
    expect(r.snapped).toBe(1);
    expect(r.words[1]).toEqual({ text: "b", startMs: 900, endMs: 1200 });
    expect(r.words[0]).toEqual({ text: "a", startMs: 0, endMs: 100 });
    expect(r.words[2].startMs).toBe(1300);
  });
  it("caps the snap at endMs - 60", () => {
    const r = snapWordStarts([{ text: "b", startMs: 500, endMs: 700 }], [[200, 900]]);
    expect(r.words[0].startMs).toBe(640);
  });
  it("snaps short45 words and keeps them monotonic", () => {
    const r = snapWordStarts(words, silences);
    expect(r.snapped).toBeGreaterThanOrEqual(10);
    expect(inSil(r.words)).toBeLessThanOrEqual(Math.floor(words.length * 0.05));
    for (let i = 1; i < r.words.length; i++) expect(r.words[i].startMs).toBeGreaterThanOrEqual(r.words[i - 1].endMs);
  });
});

describe("shiftWords", () => {
  it("subtracts the offset and clamps at 0", () => {
    const r = shiftWords([{ text: "a", startMs: 100, endMs: 300 }], -200);
    expect(r[0]).toEqual({ text: "a", startMs: 0, endMs: 100 });
  });
});

describe("validateSync", () => {
  const snapped = snapWordStarts(words, silences).words;
  const base = { scriptTokenCount: words.length, audioDurationMs, silences };
  it("accepts snapped short45 words", () => {
    const r = validateSync(snapped, base);
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it("rejects count mismatch", () => {
    expect(validateSync(snapped, { ...base, scriptTokenCount: 5 }).ok).toBe(false);
  });
  it("rejects overlap / non-monotonic", () => {
    const bad = snapped.map((w) => ({ ...w }));
    bad[5].startMs = bad[4].startMs - 10;
    expect(validateSync(bad, base).ok).toBe(false);
  });
  it("rejects overrun past audio", () => {
    const bad = snapped.map((w) => ({ ...w }));
    bad[bad.length - 1].endMs = audioDurationMs + 400;
    expect(validateSync(bad, base).ok).toBe(false);
  });
  it("rejects an inner gap > 1.5s after a non-terminal word", () => {
    const ws: WordTiming[] = [
      { text: "a", startMs: 0, endMs: 100 },
      { text: "b", startMs: 2000, endMs: 2100 },
    ];
    expect(validateSync(ws, { scriptTokenCount: 2, audioDurationMs: 2200, silences: [] }).ok).toBe(false);
    ws[0].text = "a.";
    expect(validateSync(ws, { scriptTokenCount: 2, audioDurationMs: 2200, silences: [] }).ok).toBe(true);
  });
  it("rejects a late first word", () => {
    const ws: WordTiming[] = [{ text: "a", startMs: 300, endMs: 400 }];
    expect(validateSync(ws, { scriptTokenCount: 1, audioDurationMs: 500, silences: [] }).ok).toBe(false);
  });
  it("rejects too many midpoints in silence", () => {
    expect(validateSync(words, base).ok).toBe(false);
  });
});

describe.skipIf(!hasFfmpeg)("trimLeadingSilence", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "trim-"));
  const src = path.join(dir, "in.wav");
  // 420ms silence then 1s tone
  spawnSync("ffmpeg", [
    "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono:d=0.42", "-f", "lavfi", "-i", "sine=f=440:d=1",
    "-filter_complex", "[0][1]concat=n=2:v=0:a=1", src,
  ]);
  it("trims leading silence to 50ms lead-in", async () => {
    const r = await trimLeadingSilence(src, path.join(dir, "out.wav"), [[0, 420]]);
    expect(r.trimmedMs).toBe(370);
    expect(statSync(path.join(dir, "out.wav")).size).toBeGreaterThan(0);
  });
  it("copies when no leading silence or too short", async () => {
    expect((await trimLeadingSilence(src, path.join(dir, "o2.wav"), [[1000, 1500]])).trimmedMs).toBe(0);
    expect((await trimLeadingSilence(src, path.join(dir, "o3.wav"), [[0, 60]])).trimmedMs).toBe(0);
  });
});
