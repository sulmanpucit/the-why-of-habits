/**
 * ROADMAP criterion 5: deliberately broken videos fail the matching QA check, and the good offline
 * dry-run video passes all ten. Broken clips are generated at test time with lavfi into os.tmpdir();
 * no binary fixtures are committed.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runBinary } from "@pe/audio";
import type { VideoProps } from "@pe/core";
import {
  checkAudio,
  checkContainer,
  checkDuration,
  checkFrame0,
  checkLoudness,
} from "@pe/qa/checks/media";
import { checkContrastFrames } from "@pe/qa/checks/content";
import { QA_CHECK_ORDER, runQa } from "@pe/qa/runQa";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("ffprobe", ["-version"]).status === 0;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SMOKE = path.join(root, "out/dry-run-smoke/runs/2026-12-03-pushing-your-chair-in");

type VideoSrc = "testsrc2" | "black" | "white";
type AudioSrc = "tone" | "none" | "verylow" | "quiet" | "loud" | "gap";

const TONE = "sine=f=220:sample_rate=48000";
const audioGraph: Record<Exclude<AudioSrc, "none">, { src: (t: number) => string; af: string }> = {
  tone: { src: (t) => `${TONE}:duration=${t}`, af: "loudnorm=I=-14:TP=-2:LRA=7" },
  verylow: { src: (t) => `${TONE}:duration=${t}`, af: "loudnorm=I=-14:TP=-2:LRA=7,volume=0.003" },
  quiet: { src: (t) => `${TONE}:duration=${t}`, af: "loudnorm=I=-24:TP=-2:LRA=7" },
  loud: { src: (t) => `${TONE}:duration=${t}`, af: "loudnorm=I=-14:TP=-2:LRA=7,volume=8" },
  // A 4 s hole of digital silence inside the audio (dead air).
  gap: { src: (t) => `aevalsrc='if(between(t,10,14),0,0.25*sin(2*PI*220*t))':s=48000:d=${t}`, af: "anull" },
};

let dir = "";

async function makeClip(
  name: string,
  o: { w?: number; h?: number; t: number; video?: VideoSrc; audio?: AudioSrc },
): Promise<string> {
  const { w = 1080, h = 1920, t, video = "testsrc2", audio = "tone" } = o;
  const vsrc = video === "testsrc2" ? `testsrc2=s=${w}x${h}:r=30:d=${t}` : `color=c=${video}:s=${w}x${h}:r=30:d=${t}`;
  const out = path.join(dir, `${name}.mp4`);
  const args = ["-hide_banner", "-nostats", "-loglevel", "error", "-y", "-f", "lavfi", "-i", vsrc];
  if (audio !== "none") args.push("-f", "lavfi", "-i", audioGraph[audio].src(t), "-af", audioGraph[audio].af, "-c:a", "aac", "-b:a", "128k");
  else args.push("-an");
  args.push("-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-t", String(t), out);
  await runBinary("ffmpeg", args);
  return out;
}

/** Props stub for the media checks: only the first caption's start matters to frame0. */
const propsWithFirstWord = (startMs: number) =>
  ({ captions: [{ text: "Why", startMs, endMs: startMs + 300, timestampMs: startMs, confidence: null }] }) as unknown as VideoProps;

describe.skipIf(!hasFfmpeg)("QA negative fixtures (lavfi)", { timeout: 180_000 }, () => {
  const clips: Record<string, string> = {};

  beforeAll(async () => {
    dir = mkdtempSync(path.join(os.tmpdir(), "pe-qa-"));
    const specs: Record<string, Parameters<typeof makeClip>[1]> = {
      good: { t: 45, w: 108, h: 192 },
      full: { t: 2 },
      small: { t: 2, w: 720, h: 1280 },
      short: { t: 10, w: 108, h: 192 },
      noAudio: { t: 6, w: 108, h: 192, audio: "none" },
      veryLow: { t: 12, w: 108, h: 192, audio: "verylow" },
      gap: { t: 24, w: 108, h: 192, audio: "gap" },
      quiet: { t: 12, w: 108, h: 192, audio: "quiet" },
      loud: { t: 12, w: 108, h: 192, audio: "loud" },
      black: { t: 2, w: 108, h: 192, video: "black" },
      white: { t: 4, video: "white" },
    };
    await Promise.all(Object.entries(specs).map(async ([k, s]) => (clips[k] = await makeClip(k, s))));
  }, 300_000);

  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("container: 1080x1920 h264 yuv420p 30 fps passes", async () => {
    const r = await checkContainer({ videoPath: clips.full! });
    expect(r.detail).toMatch(/1080x1920/);
    expect(r.passed).toBe(true);
  });

  it("container: a 720x1280 clip fails, naming width and height", async () => {
    const r = await checkContainer({ videoPath: clips.small! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/width 720/);
    expect(r.detail).toMatch(/height 1280/);
  });

  it("duration: 45 s matching the mix passes", async () => {
    const r = await checkDuration({ videoPath: clips.good!, mixPath: clips.good! });
    expect(r.passed).toBe(true);
  });

  it("duration: a 10 s clip fails", async () => {
    const r = await checkDuration({ videoPath: clips.short!, mixPath: clips.short! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/30-60/);
  });

  it("duration: more than 1.0 s away from the mix fails", async () => {
    const r = await checkDuration({ videoPath: clips.good!, mixPath: clips.gap! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/mix/);
  });

  it("audio: the good clip passes", async () => {
    const r = await checkAudio({ videoPath: clips.good! });
    expect(r.passed).toBe(true);
  });

  it("audio: no audio stream fails", async () => {
    const r = await checkAudio({ videoPath: clips.noAudio! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/no audio stream/);
  });

  it("audio: mean volume under -45 dB fails", async () => {
    const r = await checkAudio({ videoPath: clips.veryLow! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/mean_volume/);
  });

  it("audio: a 4 s silence gap fails as dead air", async () => {
    const r = await checkAudio({ videoPath: clips.gap! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/dead air/);
  });

  it("loudness: about -14 LUFS with TP <= -1 passes", async () => {
    const r = await checkLoudness({ videoPath: clips.good! });
    expect(r.passed, r.detail).toBe(true);
  });

  it("loudness: too quiet (-24 LUFS) fails", async () => {
    const r = await checkLoudness({ videoPath: clips.quiet! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/LUFS/);
  });

  it("loudness: too loud (clipped, TP > -1) fails", async () => {
    const r = await checkLoudness({ videoPath: clips.loud! });
    expect(r.passed).toBe(false);
  });

  it("frame0: a drawn frame with the first word at 50 ms passes", async () => {
    const r = await checkFrame0({ videoPath: clips.good!, props: propsWithFirstWord(50) });
    expect(r.passed, r.detail).toBe(true);
  });

  it("frame0: a blank (black) frame 0 fails", async () => {
    const r = await checkFrame0({ videoPath: clips.black!, props: propsWithFirstWord(0) });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/stddev/);
  });

  it("frame0: a first word after 100 ms fails (SCRIPT-03)", async () => {
    const r = await checkFrame0({ videoPath: clips.good!, props: propsWithFirstWord(300) });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/first word/);
  });

  it("contrast frames: a white caption band fails", async () => {
    const r = await checkContrastFrames({ videoPath: clips.white! });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/below/);
  });

  it("runQa never throws: a missing file turns into failed checks in fixed order", async () => {
    const props = JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/plan.json"), "utf8")) as unknown as VideoProps;
    const r = await runQa({ videoPath: path.join(dir, "missing.mp4"), props, mixPath: path.join(dir, "missing.m4a"), run: { voice: "x", provider: "fixture" } });
    expect(r.passed).toBe(false);
    expect(r.checks.map((c) => c.id)).toEqual(QA_CHECK_ORDER);
    expect(r.checks.find((c) => c.id === "container")!.passed).toBe(false);
  });
});

describe.skipIf(!hasFfmpeg)("QA good path: offline neon dry-run video", { timeout: 180_000 }, () => {
  const have = existsSync(path.join(SMOKE, "video.mp4"));
  it.skipIf(!have)("passes all ten checks (run `pnpm run smoke:dry-run` first)", async () => {
    const read = (f: string) => JSON.parse(readFileSync(path.join(SMOKE, f), "utf8"));
    const report = await runQa({
      videoPath: path.join(SMOKE, "video.mp4"),
      props: read("props.json") as VideoProps,
      mixPath: path.join(SMOKE, "mix.m4a"),
      run: read("run.json"),
    });
    for (const c of report.checks) console.log(`[qa good-path] ${c.passed ? "PASS" : "FAIL"} ${c.id}: ${c.detail}`);
    expect(report.checks.map((c) => c.id)).toEqual(QA_CHECK_ORDER);
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
    expect(report.passed).toBe(true);
  });
  if (!have) it("good-path video absent: run `pnpm run smoke:dry-run` to enable the good-path test", () => {});
});
