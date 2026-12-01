import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { VideoProps } from "@pe/core";

const here = path.dirname(fileURLToPath(import.meta.url));
const entryPoint = path.resolve(here, "..", "..", "video", "src", "index.ts");

export async function renderShort(
  props: VideoProps,
  opts: { publicDir: string; out: string; concurrency: number },
): Promise<void> {
  const serveUrl = await bundle({ entryPoint, publicDir: opts.publicDir });
  const composition = await selectComposition({ serveUrl, id: "Short", inputProps: props });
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
    timeoutInMilliseconds: 120000,
    concurrency: opts.concurrency,
    outputLocation: opts.out,
    inputProps: props,
  });
}
