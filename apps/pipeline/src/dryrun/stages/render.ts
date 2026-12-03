import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { buildVideoProps, CaptionMeasureSchema } from "@pe/core";
import { renderShort } from "@pe/render";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import { log } from "../context";

export const MIX_FILE = "mix.m4a";

/** Real render stage (plan 02-10 may extend it). Props come straight from buildVideoProps. */
export async function renderStage(ctx: DryRunContext): Promise<void> {
  const audio = ctx.audio!;
  // props.beats (plan 02-07) are word-timed by buildVideoProps: never drop, rebuild or reorder them here.
  const props = { ...buildVideoProps(ctx.script!, audio.words, audio.audioDurationMs), audioFile: MIX_FILE };
  ctx.props = props;
  await writeArtifact(ctx, "props.json", props);

  const publicDir = path.join(ctx.outDir, "public");
  await mkdir(publicDir, { recursive: true });
  await copyFile(audio.mixPath, path.join(publicDir, MIX_FILE));

  const out = path.join(ctx.outDir, "video.mp4");
  const t0 = Date.now();
  const result = await (ctx.deps.render ?? renderShort)(props, { publicDir, out, concurrency: ctx.opts.concurrency });
  ctx.videoPath = out;
  // Plan 02-10: keep the Chrome caption measurement so QA judges overflow on real font metrics.
  // A fake render (tests) returns void, and captionMeasure then stays undefined.
  const measured = result ? CaptionMeasureSchema.safeParse(result.captionMeasure) : null;
  if (measured?.success) {
    ctx.props = { ...props, captionMeasure: measured.data };
    await writeArtifact(ctx, "props.json", ctx.props);
    log(ctx, `caption measure: ${measured.data.method}, widest ${measured.data.maxWidthPx}px, overflow ${measured.data.overflowPages.length}`);
  }
  log(ctx, `rendered ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s (concurrency ${ctx.opts.concurrency})`);
}
