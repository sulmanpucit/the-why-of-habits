// Spike renderer: node render.ts [bold|paper|neon|all] [--stills]
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildVideoProps, ScriptSchema, WordsFileSchema } from "../../../packages/core/src/index.ts";
import { probeDurationMs } from "../../../packages/audio/src/index.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const req = createRequire(path.join(root, "packages/render/package.json"));
const { bundle } = req("@remotion/bundler");
const { renderMedia, renderStill, selectComposition } = req("@remotion/renderer");

const which = process.argv[2] ?? "all";
const stills = process.argv.includes("--stills");
const themes = which === "all" ? ["bold", "paper", "neon"] : [which];

const fx = path.join(root, "fixtures/short45");
const script = ScriptSchema.parse(JSON.parse(await readFile(path.join(fx, "script.json"), "utf8")));
const words = WordsFileSchema.parse(JSON.parse(await readFile(path.join(fx, "words.json"), "utf8"))).words;
const audioDurationMs = await probeDurationMs(path.join(fx, "narration.mp3"));
const vp = buildVideoProps(script, words, audioDurationMs);
const inputProps = { audioDurationMs, captionPages: vp.captionPages };

const videoNm = path.join(root, "packages/video/node_modules");
const serveUrl = await bundle({
  entryPoint: path.join(here, "src/Main.tsx"),
  publicDir: fx,
  webpackOverride: (c: any) => ({ ...c, resolve: { ...c.resolve, modules: [videoNm, "node_modules"] } }),
});

const out = path.join(root, "out/spike-motion");
await mkdir(out, { recursive: true });
for (const th of themes) {
  const id = `style-${th}`;
  const composition = await selectComposition({ serveUrl, id, inputProps, chromiumOptions: { gl: "swangle" } });
  if (stills) {
    const frames = [20, 95, 160, 250, 400, 500, 600, 700, 800, 905, 1000, 1080, 1180, 1300, 1400, 1460];
    for (const fr of frames) {
      await renderStill({ composition, serveUrl, frame: fr, inputProps, output: path.join(out, th, `f${String(fr).padStart(4, "0")}.png`), chromiumOptions: { gl: "swangle" } });
    }
    console.log(`stills: ${th}`);
    continue;
  }
  const t0 = Date.now();
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 20,
    pixelFormat: "yuv420p",
    audioCodec: "aac",
    chromiumOptions: { gl: "swangle" },
    concurrency: 4,
    outputLocation: path.join(out, `${th}.mp4`),
    inputProps,
  });
  console.log(`video: ${th} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
