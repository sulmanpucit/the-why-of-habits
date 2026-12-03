/** QA checks that read the rendered MP4 with ffprobe/ffmpeg (argument arrays only, T-02-10-1). */
import { detectSilences, measureLoudness, runBinary } from "@pe/audio";
import type { VideoProps } from "@pe/core";
import { frame0Gray, grayStats } from "../frames";
import { durationSec, parseRate, probe } from "../probe";
import { QA_THRESHOLDS as T } from "../thresholds";

export type CheckResult = { id: string; passed: boolean; detail: string };

const r = (id: string, problems: string[], ok: string): CheckResult =>
  problems.length ? { id, passed: false, detail: problems.join("; ") } : { id, passed: true, detail: ok };

/** 1. Container: the QA_THRESHOLDS frame size, codec, pixel format and frame rate. */
export async function checkContainer(input: { videoPath: string }): Promise<CheckResult> {
  const info = await probe(input.videoPath);
  const v = info.streams.find((s) => s.codec_type === "video");
  if (!v) return { id: "container", passed: false, detail: "no video stream" };
  const fps = parseRate(v.r_frame_rate ?? v.avg_frame_rate);
  const problems: string[] = [];
  if (v.width !== T.width) problems.push(`width ${v.width} (need ${T.width})`);
  if (v.height !== T.height) problems.push(`height ${v.height} (need ${T.height})`);
  if (v.codec_name !== T.codec) problems.push(`codec ${v.codec_name} (need ${T.codec})`);
  if (v.pix_fmt !== T.pixFmt) problems.push(`pix_fmt ${v.pix_fmt} (need ${T.pixFmt})`);
  if (!(Math.abs(fps - T.fps) < 0.01)) problems.push(`fps ${Number.isFinite(fps) ? fps.toFixed(2) : "?"} (need ${T.fps})`);
  return r("container", problems, `${v.width}x${v.height} ${v.codec_name} ${v.pix_fmt} ${fps} fps`);
}

/** 2. Duration in [30, 60] s and within 1.0 s of the mix. */
export async function checkDuration(input: { videoPath: string; mixPath: string }): Promise<CheckResult> {
  const video = durationSec(await probe(input.videoPath));
  const mix = durationSec(await probe(input.mixPath));
  const problems: string[] = [];
  if (!(video >= T.minDurSec && video <= T.maxDurSec)) {
    problems.push(`${video.toFixed(2)} s outside ${T.minDurSec}-${T.maxDurSec} s`);
  }
  const delta = Math.abs(video - mix);
  if (!(delta <= T.maxMixDeltaSec)) {
    problems.push(`differs from the mix (${mix.toFixed(2)} s) by ${delta.toFixed(2)} s (max ${T.maxMixDeltaSec} s)`);
  }
  return r("duration", problems, `${video.toFixed(2)} s, mix ${mix.toFixed(2)} s`);
}

/** volumedetect mean_volume in dB for the first audio stream. */
async function meanVolumeDb(file: string): Promise<number> {
  const { stderr } = await runBinary("ffmpeg", [
    "-hide_banner", "-nostats", "-i", file, "-vn", "-af", "volumedetect", "-f", "null", "-",
  ]);
  const m = /mean_volume:\s*(-?[\d.]+|-inf)\s*dB/.exec(stderr);
  if (!m) throw new Error("volumedetect mean_volume not found");
  return m[1] === "-inf" ? Number.NEGATIVE_INFINITY : Number.parseFloat(m[1]!);
}

/** 3. Audio present (aac), not dead (mean volume), and no dead air longer than 2.5 s. */
export async function checkAudio(input: { videoPath: string }): Promise<CheckResult> {
  const info = await probe(input.videoPath);
  const a = info.streams.find((s) => s.codec_type === "audio");
  if (!a) return { id: "audio", passed: false, detail: "no audio stream" };
  const problems: string[] = [];
  if (a.codec_name !== T.audioCodec) problems.push(`audio codec ${a.codec_name} (need ${T.audioCodec})`);
  const mean = await meanVolumeDb(input.videoPath);
  if (!(mean >= T.minMeanVolumeDb)) problems.push(`mean_volume ${mean.toFixed(1)} dB < ${T.minMeanVolumeDb} dB`);
  const durMs = Math.round(durationSec(info) * 1000);
  const silences = await detectSilences(input.videoPath, {
    noiseDb: T.silenceNoiseDb,
    minDurSec: T.maxDeadAirSec,
    audioDurationMs: Number.isFinite(durMs) ? durMs : undefined,
  });
  const dead = silences.filter(([s, e]) => e - s >= T.maxDeadAirSec * 1000);
  if (dead.length) {
    problems.push(`dead air ${dead.map(([s, e]) => `${(s / 1000).toFixed(1)}-${(e / 1000).toFixed(1)} s`).join(", ")} (max ${T.maxDeadAirSec} s)`);
  }
  return r("audio", problems, `${a.codec_name}, mean_volume ${mean.toFixed(1)} dB, no dead air`);
}

/** 4. Loudness: integrated within target +- tolerance and true peak at or under the cap. */
export async function checkLoudness(input: { videoPath: string }): Promise<CheckResult> {
  const { integratedLufs: i, truePeakDb: tp } = await measureLoudness(input.videoPath);
  const problems: string[] = [];
  if (!(Math.abs(i - T.lufsTarget) <= T.lufsTol)) {
    problems.push(`${i.toFixed(1)} LUFS outside ${T.lufsTarget} +- ${T.lufsTol}`);
  }
  if (!(tp <= T.maxTruePeakDb)) problems.push(`true peak ${tp.toFixed(1)} dBTP > ${T.maxTruePeakDb}`);
  return r("loudness", problems, `${i.toFixed(1)} LUFS, TP ${tp.toFixed(1)} dBTP`);
}

/** 9. Frame 0 shows the hook (not uniform) and the voice starts within 100 ms (SCRIPT-03). */
export async function checkFrame0(input: { videoPath: string; props: Pick<VideoProps, "captions"> }): Promise<CheckResult> {
  const px = await frame0Gray(input.videoPath, T.width / 4, T.height / 4);
  const { stddev } = grayStats(px);
  const first = input.props.captions?.[0]?.startMs;
  const problems: string[] = [];
  if (!(stddev >= T.minFrame0StdDev)) problems.push(`frame 0 is blank (stddev ${stddev.toFixed(1)} < ${T.minFrame0StdDev})`);
  if (first === undefined) problems.push("no captions, so no first word");
  else if (first > T.maxFirstWordMs) problems.push(`first word starts at ${first} ms (max ${T.maxFirstWordMs} ms)`);
  return r("frame0", problems, `frame 0 stddev ${stddev.toFixed(1)}, first word at ${first} ms`);
}
