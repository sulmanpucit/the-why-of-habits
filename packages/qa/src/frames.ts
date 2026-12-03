import { spawn } from "node:child_process";

/** Run ffmpeg with an argument array and collect binary stdout (raw frames). */
function ffmpegRaw(args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args);
    const chunks: Buffer[] = [];
    let stderr = "";
    p.stdout.on("data", (d: Buffer) => chunks.push(d));
    p.stderr.on("data", (d) => (stderr += d));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code !== 0) reject(new Error(`ffmpeg failed (${code}): ${stderr.slice(-600)}`));
      else resolve(Buffer.concat(chunks));
    });
  });
}

export type Crop = { w: number; h: number; x: number; y: number };

/**
 * Grayscale raw frames sampled every `everySec` seconds (t = 0, everySec, ...), cropped to `crop`.
 * One ffmpeg call; the buffer is split by frame size.
 */
export async function sampleGrayFrames(file: string, everySec: number, crop: Crop): Promise<Uint8Array[]> {
  const buf = await ffmpegRaw([
    "-hide_banner", "-nostats", "-loglevel", "error", "-i", file, "-an",
    "-vf", `fps=1/${everySec}:round=down,crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},format=gray`,
    "-f", "rawvideo", "-",
  ]);
  const size = crop.w * crop.h;
  const out: Uint8Array[] = [];
  for (let off = 0; off + size <= buf.length; off += size) out.push(buf.subarray(off, off + size));
  return out;
}

/** Frame 0 in grayscale, scaled down to w x h for a cheap stddev. */
export async function frame0Gray(file: string, w: number, h: number): Promise<Uint8Array> {
  const buf = await ffmpegRaw([
    "-hide_banner", "-nostats", "-loglevel", "error", "-i", file, "-an", "-frames:v", "1",
    "-vf", `scale=${w}:${h},format=gray`, "-f", "rawvideo", "-",
  ]);
  if (buf.length < w * h) throw new Error(`frame 0 not decodable (${buf.length} bytes)`);
  return buf.subarray(0, w * h);
}

/** Median, mean and standard deviation of 8-bit gray pixels (histogram based). */
export function grayStats(px: Uint8Array): { median: number; mean: number; stddev: number } {
  if (px.length === 0) return { median: 0, mean: 0, stddev: 0 };
  const hist = new Uint32Array(256);
  for (const v of px) hist[v]!++;
  let sum = 0;
  for (let v = 0; v < 256; v++) sum += v * hist[v]!;
  const mean = sum / px.length;
  let sq = 0;
  for (let v = 0; v < 256; v++) sq += hist[v]! * (v - mean) ** 2;
  const half = px.length / 2;
  let acc = 0;
  let median = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= half) {
      median = v;
      break;
    }
  }
  return { median, mean, stddev: Math.sqrt(sq / px.length) };
}

/** An 8-bit gray level as a #rrggbb hex for contrastRatio. */
export function grayHex(v: number): string {
  const h = Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
  return `#${h}${h}${h}`;
}
