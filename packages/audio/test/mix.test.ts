import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generateBed } from "../src/bed";
import { measureLoudness } from "../src/loudness";
import { LOUDNESS_TARGET, mixNarrationWithMusic } from "../src/mix";
import { probeDurationMs } from "../src/probe";

const root = path.resolve(__dirname, "../../..");
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const md5 = (f: string) => createHash("md5").update(readFileSync(f)).digest("hex");

describe.skipIf(!hasFfmpeg)("generated bed + mix (ffmpeg)", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "mix-"));

  it("generateBed is deterministic per seed", async () => {
    const a = path.join(dir, "a.wav");
    const b = path.join(dir, "b.wav");
    const c = path.join(dir, "c.wav");
    await generateBed(a, { seed: "s1", durationSec: 20 });
    await generateBed(b, { seed: "s1", durationSec: 20 });
    await generateBed(c, { seed: "s2", durationSec: 20 });
    expect(md5(a)).toBe(md5(b));
    expect(md5(a)).not.toBe(md5(c));
  }, 240_000);

  it("mixes to -14 LUFS +-1 and true peak <= -1 dBTP", async () => {
    const narration = path.join(root, "fixtures/short45/narration.mp3");
    const nMs = await probeDurationMs(narration);
    const bed = path.join(dir, "bed.wav");
    await generateBed(bed, { seed: "mix", durationSec: nMs / 1000 + 2 });
    const out = path.join(dir, "mix.m4a");
    const r = await mixNarrationWithMusic({ narrationPath: narration, musicPath: bed, outPath: out, seed: "mix" });
    const m = await measureLoudness(out);
    expect(m.integratedLufs).toBeGreaterThanOrEqual(LOUDNESS_TARGET.integratedLufs - LOUDNESS_TARGET.tolerance - 0.001);
    expect(m.integratedLufs).toBeLessThanOrEqual(LOUDNESS_TARGET.integratedLufs + LOUDNESS_TARGET.tolerance + 0.001);
    expect(m.truePeakDb).toBeLessThanOrEqual(LOUDNESS_TARGET.maxTruePeakDb);
    expect(r.durationMs).toBeGreaterThanOrEqual(nMs);
  }, 300_000);
});
