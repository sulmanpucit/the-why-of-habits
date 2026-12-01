import { spawn } from "node:child_process";

/** Returns media duration in ms via ffprobe (args array, no shell). */
export function probeDurationMs(file: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => {
      const sec = Number.parseFloat(out.trim());
      if (code !== 0 || !Number.isFinite(sec)) {
        reject(new Error(`ffprobe failed (${code}): ${err}`));
      } else {
        resolve(Math.round(sec * 1000));
      }
    });
  });
}
