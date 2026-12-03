import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { CaptionMeasure, VideoProps } from "@pe/core";

const here = path.dirname(fileURLToPath(import.meta.url));
const entryPoint = path.resolve(here, "..", "..", "video", "src", "index.ts");

/**
 * What a render reports back. captionMeasure comes from the Short composition's calculateMetadata,
 * which measures caption pages with real font metrics in Chrome (plan 02-10).
 */
export type RenderResult = { compositionProps: VideoProps; captionMeasure?: CaptionMeasure };

export async function renderShort(
  props: VideoProps,
  opts: { publicDir: string; out: string; concurrency: number },
): Promise<RenderResult> {
  const serveUrl = await bundle({ entryPoint, publicDir: opts.publicDir });
  // R-3: software GL everywhere so local pixels match CI.
  const composition = await selectComposition({
    serveUrl,
    id: "Short",
    inputProps: props,
    chromiumOptions: { gl: "swangle" },
  });
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 20,
    x264Preset: "medium",
    pixelFormat: "yuv420p",
    audioCodec: "aac",
    enforceAudioTrack: true,
    chromeMode: "headless-shell",
    chromiumOptions: { gl: "swangle" },
    timeoutInMilliseconds: 240000,
    concurrency: opts.concurrency,
    outputLocation: opts.out,
    inputProps: props,
  });
  const compositionProps = composition.props as VideoProps;
  return { compositionProps, captionMeasure: compositionProps.captionMeasure };
}
