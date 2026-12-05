import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { MusicManifest, MusicTrack } from "@pe/core";
import { parseEbur128, parseLoudnormJson } from "../src/loudness";
import { loadMusicManifest, pickTrack, resolveTrackPath, verifyTrackFile } from "../src/music";

const root = path.resolve(__dirname, "../../..");

const track = (id: string, over: Partial<MusicTrack> = {}): MusicTrack => ({
  id,
  file: `${id}.mp3`,
  title: id,
  artist: "a",
  sourceUrl: "https://example.com/x",
  license: "CC0-1.0",
  proof: "p",
  sha256: "0".repeat(64),
  durationSec: 60,
  mood: "curious",
  blocked: false,
  ...over,
});
const manifest = (...tracks: MusicTrack[]): MusicManifest => ({ version: 1, tracks });

describe("loadMusicManifest", () => {
  it("loads the committed CC0 pack and every file matches its sha256", async () => {
    const dir = path.join(root, "assets/music");
    const m = await loadMusicManifest(dir);
    expect(m.tracks.length).toBeGreaterThanOrEqual(12);
    for (const t of m.tracks) {
      expect(t.license).toBe("CC0-1.0");
      expect(await verifyTrackFile(t, dir)).toBe(true);
    }
  });
});

describe("verifyTrackFile", () => {
  it("checks sha256", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "music-"));
    writeFileSync(path.join(dir, "a.mp3"), "hello");
    const good = track("a", { sha256: createHash("sha256").update("hello").digest("hex") });
    expect(await verifyTrackFile(good, dir)).toBe(true);
    expect(await verifyTrackFile(track("a"), dir)).toBe(false);
  });
  it("rejects path escape", () => {
    expect(() => resolveTrackPath(track("a", { file: "../a.mp3" }), "/tmp/x")).toThrow();
  });
});

describe("pickTrack", () => {
  it("returns generated when no usable tracks", () => {
    expect(pickTrack(manifest(), { seed: "s", recent: [] })).toBe("generated");
    expect(pickTrack(manifest(track("a", { blocked: true })), { seed: "s", recent: [] })).toBe("generated");
  });
  it("skips blocked and the last 8 recents, deterministically", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `t${i}`);
    const m = manifest(...ids.map((id) => track(id, { blocked: id === "t11" })));
    const recent = ids.slice(0, 8);
    for (let s = 0; s < 20; s++) {
      const pick = pickTrack(m, { seed: `seed${s}`, recent });
      expect(["t8", "t9", "t10"]).toContain(pick);
      expect(pickTrack(m, { seed: `seed${s}`, recent })).toBe(pick);
    }
  });
  it("picks the least recently used when all are recent", () => {
    const m = manifest(track("a"), track("b"), track("c"));
    expect(pickTrack(m, { seed: "s", recent: ["b", "c", "a"] })).toBe("b");
  });
});

describe("loudness parsers", () => {
  it("parses loudnorm json", () => {
    const err = `[Parsed_loudnorm_0 @ 0x1]
{
\t"input_i" : "-20.31",
\t"input_tp" : "-3.20",
\t"input_lra" : "5.10",
\t"input_thresh" : "-30.90",
\t"output_i" : "-14.10",
\t"target_offset" : "0.10"
}`;
    expect(parseLoudnormJson(err)).toEqual({
      input_i: -20.31,
      input_tp: -3.2,
      input_lra: 5.1,
      input_thresh: -30.9,
      target_offset: 0.1,
    });
  });
  it("parses ebur128 summary", () => {
    const err = `[Parsed_ebur128_0 @ 0x1] Summary:

  Integrated loudness:
    I:         -14.2 LUFS
    Threshold: -24.3 LUFS

  Loudness range:
    LRA:         5.0 LU

  True peak:
    Peak:       -1.6 dBFS`;
    expect(parseEbur128(err)).toEqual({ integratedLufs: -14.2, truePeakDb: -1.6 });
  });
});
