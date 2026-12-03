import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { buildVideoProps } from "@pe/core";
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
  await (ctx.deps.render ?? renderShort)(props, { publicDir, out, concurrency: ctx.opts.concurrency });
  ctx.videoPath = out;
  log(ctx, `rendered ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s (concurrency ${ctx.opts.concurrency})`);
}
