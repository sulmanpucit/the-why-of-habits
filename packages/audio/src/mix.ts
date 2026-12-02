import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { measureLoudness, parseLoudnormJson } from "./loudness";
import { probeDurationMs } from "./probe";
import { runBinary } from "./silence";

export const LOUDNESS_TARGET = { integratedLufs: -14, tolerance: 1, maxTruePeakDb: -1.0 } as const;

export interface MixOptions {
  narrationPath: string;
  musicPath: string;
  outPath: string;
  seed: string;
  /** Override the seeded start offset into the music track (seconds). */
  musicOffsetSec?: number;
}

export interface MixResult {
  outPath: string;
  integratedLufs: number;
  truePeakDb: number;
  durationMs: number;
}

const TAIL_SEC = 0.6;
const FADE_OUT_SEC = 1.5;

function seededFraction(seed: string): number {
  return createHash("sha256").update(`musicoffset:${seed}`).digest().readUInt32BE(0) / 0xffffffff;
}

/** Narration + music: sidechain-ducked music under the voice, then two-pass loudnorm to -14 LUFS / -1.5 dBTP. */
export async function mixNarrationWithMusic(opts: MixOptions): Promise<MixResult> {
  const narrMs = await probeDurationMs(opts.narrationPath);
  const musicMs = await probeDurationMs(opts.musicPath);
  const narrSec = narrMs / 1000;
  const needed = narrSec + TAIL_SEC;
  const trackSec = musicMs / 1000;
  const slack = Math.max(0, trackSec - needed);
  const offset = opts.musicOffsetSec ?? Math.floor(seededFraction(opts.seed) * slack * 10) / 10;
  const loop = trackSec < needed + (opts.musicOffsetSec ?? 0);

  const fmt = "aformat=sample_rates=48000:channel_layouts=stereo";
  const graph = [
    `[0:a]${fmt},loudnorm=I=-16:TP=-2:LRA=7,${fmt},apad=pad_dur=${TAIL_SEC},asplit=2[nar][sc]`,
    `[1:a]${fmt},atrim=start=${offset.toFixed(3)}:duration=${needed.toFixed(3)},asetpts=PTS-STARTPTS,` +
      `volume=0.35,afade=t=in:st=0:d=0.5,afade=t=out:st=${Math.max(0, needed - FADE_OUT_SEC).toFixed(3)}:d=${FADE_OUT_SEC}[mus]`,
    `[mus][sc]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350[ducked]`,
    `[nar][ducked]amix=inputs=2:normalize=0:duration=first[mix]`,
  ].join(";");

  const dir = await mkdtemp(path.join(tmpdir(), "pe-mix-"));
  try {
    const mixWav = path.join(dir, "mix.wav");
    await runBinary("ffmpeg", [
      "-hide_banner", "-nostats", "-y",
      "-i", opts.narrationPath,
      ...(loop ? ["-stream_loop", "-1"] : []),
      "-i", opts.musicPath,
      "-filter_complex", graph,
      "-map", "[mix]",
      "-c:a", "pcm_f32le",
      mixWav,
    ]);

    const target = "I=-14:TP=-2.0:LRA=11";
    const { stderr } = await runBinary("ffmpeg", [
      "-hide_banner", "-nostats", "-i", mixWav,
      "-af", `loudnorm=${target}:print_format=json`,
      "-f", "null", "-",
    ]);
    const m = parseLoudnormJson(stderr);
    await runBinary("ffmpeg", [
      "-hide_banner", "-nostats", "-y", "-i", mixWav,
      "-af",
      `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:` +
        `measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,${fmt}`,
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
      opts.outPath,
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }

  const { integratedLufs, truePeakDb } = await measureLoudness(opts.outPath);
  return { outPath: opts.outPath, integratedLufs, truePeakDb, durationMs: await probeDurationMs(opts.outPath) };
}
