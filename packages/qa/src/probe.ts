import { runBinary } from "@pe/audio";

export interface ProbeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  pix_fmt?: string;
  r_frame_rate?: string;
  avg_frame_rate?: string;
}

export interface ProbeInfo {
  streams: ProbeStream[];
  format: { duration?: string };
}

/** ffprobe JSON for a media file (argument-array spawn, no shell; T-02-10-1). */
export async function probe(file: string): Promise<ProbeInfo> {
  const { stdout } = await runBinary("ffprobe", [
    "-v", "error", "-print_format", "json", "-show_streams", "-show_format", file,
  ]);
  const j = JSON.parse(stdout) as Partial<ProbeInfo>;
  return { streams: j.streams ?? [], format: j.format ?? {} };
}

/** "30/1" or "30000/1001" -> frames per second (NaN when unparseable). */
export function parseRate(rate: string | undefined): number {
  if (!rate) return Number.NaN;
  const [n, d] = rate.split("/").map(Number);
  if (!Number.isFinite(n) || !d) return Number.NaN;
  return n! / d;
}

export function durationSec(info: ProbeInfo): number {
  return Number.parseFloat(info.format.duration ?? "NaN");
}
