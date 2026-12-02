import { runBinary } from "./silence";

export interface LoudnormStats {
  input_i: number;
  input_tp: number;
  input_lra: number;
  input_thresh: number;
  target_offset: number;
}

/** Parse the JSON block printed by loudnorm=print_format=json (last {...} in stderr). */
export function parseLoudnormJson(stderr: string): LoudnormStats {
  const end = stderr.lastIndexOf("}");
  const start = stderr.lastIndexOf("{", end);
  if (start < 0 || end < 0) throw new Error("loudnorm JSON not found in ffmpeg output");
  const j = JSON.parse(stderr.slice(start, end + 1)) as Record<string, string>;
  const n = (k: string): number => {
    const v = Number.parseFloat(j[k]);
    if (!Number.isFinite(v)) throw new Error(`loudnorm JSON missing ${k}`);
    return v;
  };
  return {
    input_i: n("input_i"),
    input_tp: n("input_tp"),
    input_lra: n("input_lra"),
    input_thresh: n("input_thresh"),
    target_offset: n("target_offset"),
  };
}

/** Parse an ebur128=peak=true summary: integrated `I:` LUFS and true `Peak:` dBFS. */
export function parseEbur128(stderr: string): { integratedLufs: number; truePeakDb: number } {
  const summary = stderr.slice(stderr.lastIndexOf("Summary:") >= 0 ? stderr.lastIndexOf("Summary:") : 0);
  const i = /^\s*I:\s*(-?[\d.]+)\s*LUFS/m.exec(summary);
  const p = /^\s*Peak:\s*(-?[\d.]+)\s*dBFS/m.exec(summary);
  if (!i || !p) throw new Error("ebur128 summary not found");
  return { integratedLufs: Number.parseFloat(i[1]), truePeakDb: Number.parseFloat(p[1]) };
}

export async function measureLoudness(file: string): Promise<{ integratedLufs: number; truePeakDb: number }> {
  const { stderr } = await runBinary("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-i",
    file,
    "-filter_complex",
    "ebur128=peak=true",
    "-f",
    "null",
    "-",
  ]);
  return parseEbur128(stderr);
}
