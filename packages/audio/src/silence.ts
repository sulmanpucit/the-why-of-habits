import { spawn } from "node:child_process";
import { copyFile } from "node:fs/promises";

export type Silence = [startMs: number, endMs: number];

/** Run a binary with an argument array (never a shell) and capture stdout/stderr. */
export function runBinary(cmd: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => (stderr += d));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code !== 0) reject(new Error(`${cmd} failed (${code}): ${stderr.slice(-800)}`));
      else resolve({ stdout, stderr });
    });
  });
}

/** Pure parser for ffmpeg silencedetect stderr. A trailing start with no end is closed at audioDurationMs. */
export function parseSilencedetect(stderr: string, audioDurationMs?: number): Silence[] {
  const out: Silence[] = [];
  let open: number | null = null;
  for (const line of stderr.split("\n")) {
    const s = /silence_start:\s*(-?[\d.]+)/.exec(line);
    if (s) {
      open = Math.max(0, Math.round(Number.parseFloat(s[1]) * 1000));
      continue;
    }
    const e = /silence_end:\s*(-?[\d.]+)/.exec(line);
    if (e) {
      out.push([open ?? 0, Math.round(Number.parseFloat(e[1]) * 1000)]);
      open = null;
    }
  }
  if (open !== null && audioDurationMs !== undefined && audioDurationMs > open) out.push([open, audioDurationMs]);
  return out;
}

export async function detectSilences(
  file: string,
  opts: { noiseDb?: number; minDurSec?: number; audioDurationMs?: number } = {},
): Promise<Silence[]> {
  const { noiseDb = -35, minDurSec = 0.12 } = opts;
  const { stderr } = await runBinary("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-i",
    file,
    "-af",
    `silencedetect=noise=${noiseDb}dB:d=${minDurSec}`,
    "-f",
    "null",
    "-",
  ]);
  return parseSilencedetect(stderr, opts.audioDurationMs);
}

export const LEAD_IN_KEEP_MS = 50;
export const MIN_TRIM_MS = 80;

/** Trim a leading silence [0,b] down to 50 ms of lead-in so the first word starts at <= 100 ms (D-07, SCRIPT-03). */
export async function trimLeadingSilence(
  inPath: string,
  outPath: string,
  silences: Silence[],
): Promise<{ trimmedMs: number }> {
  const lead = silences.find(([a]) => a <= 20);
  if (!lead || lead[1] - lead[0] < MIN_TRIM_MS) {
    await copyFile(inPath, outPath);
    return { trimmedMs: 0 };
  }
  const trimmedMs = Math.max(0, lead[1] - LEAD_IN_KEEP_MS);
  const codec = outPath.endsWith(".mp3") ? ["-c:a", "libmp3lame", "-q:a", "2"] : [];
  await runBinary("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-y",
    "-i",
    inPath,
    "-ss",
    (trimmedMs / 1000).toFixed(3),
    ...codec,
    outPath,
  ]);
  return { trimmedMs };
}
