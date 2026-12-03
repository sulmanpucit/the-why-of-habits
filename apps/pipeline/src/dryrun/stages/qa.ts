import { runBinary } from "@pe/audio";
import { QaReportSchema } from "@pe/core";
import type { QaReport } from "@pe/core";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import { log } from "../context";
import type { QaFn } from "../types";
import { EXIT_CODES } from "../types";

interface ProbeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  pix_fmt?: string;
}

/** Minimal ffprobe QA: format, codecs, duration window and caption sync. */
export async function minimalQa(videoPath: string, syncOk: boolean): Promise<QaReport> {
  const { stdout } = await runBinary("ffprobe", [
    "-v", "error", "-show_streams", "-show_format", "-of", "json", videoPath,
  ]);
  const info = JSON.parse(stdout) as { streams?: ProbeStream[]; format?: { duration?: string } };
  const streams = info.streams ?? [];
  const v = streams.find((s) => s.codec_type === "video");
  const a = streams.find((s) => s.codec_type === "audio");
  const dur = Number.parseFloat(info.format?.duration ?? "NaN");
  const checks = [
    { id: "resolution", passed: v?.width === 1080 && v?.height === 1920, detail: `${v?.width}x${v?.height}` },
    { id: "video-codec", passed: v?.codec_name === "h264", detail: String(v?.codec_name) },
    { id: "pix-fmt", passed: v?.pix_fmt === "yuv420p", detail: String(v?.pix_fmt) },
    { id: "audio-codec", passed: a?.codec_name === "aac", detail: String(a?.codec_name) },
    { id: "duration", passed: dur >= 30 && dur <= 60, detail: `${dur.toFixed(2)}s (30-60s)` },
    { id: "caption-sync", passed: syncOk, detail: syncOk ? "ok" : "sync check failed" },
  ];
  return { passed: checks.every((c) => c.passed), checks };
}

// STUB: replaced by plan 02-10 (full QA gate). Uses deps.qa when injected, else minimalQa.
export async function qaStage(ctx: DryRunContext, buildRun: () => Parameters<QaFn>[0]["run"]): Promise<void> {
  const report = ctx.deps.qa
    ? await ctx.deps.qa({ videoPath: ctx.videoPath!, props: ctx.props!, mixPath: ctx.audio!.mixPath, run: buildRun() })
    : await minimalQa(ctx.videoPath!, ctx.audio!.sync.ok);
  ctx.qa = QaReportSchema.parse(report);
  await writeArtifact(ctx, "qa.json", ctx.qa);
  if (!ctx.qa.passed) {
    ctx.exitCode = EXIT_CODES.qa;
    log(ctx, `QA failed: ${ctx.qa.checks.filter((c) => !c.passed).map((c) => c.id).join(", ")}`);
  }
}
