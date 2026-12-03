// Renders one still per neon beat type from the NeonGallery composition (plan 02-15).
// Usage: pnpm exec tsx scripts/beat-stills.ts [--out out/stills/neon] [--frame 60] [--only type,type]
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BEAT_EXAMPLES } from "../packages/video/src/beats/examples.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// @remotion/bundler and @remotion/renderer are dependencies of @pe/render (pnpm does not hoist them).
const req = createRequire(path.join(root, "packages/render/package.json"));
const { bundle } = req("@remotion/bundler") as typeof import("@remotion/bundler");
const { openBrowser, renderStill, selectComposition } = req("@remotion/renderer") as typeof import("@remotion/renderer");

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const outDir = path.resolve(root, arg("out") ?? "out/stills/neon");
const frameInSlot = Number(arg("frame") ?? 60);
const only = arg("only")?.split(",");
const SLOT = 90; // GALLERY_SLOT in packages/video/src/neon/Gallery.tsx

const serveUrl = await bundle({ entryPoint: path.join(root, "packages/video/src/index.ts") });
const chromiumOptions = { gl: "swangle" } as const;
const puppeteerInstance = await openBrowser("chrome", { chromiumOptions, chromeMode: "headless-shell" });
try {
  const composition = await selectComposition({ serveUrl, id: "NeonGallery", inputProps: {}, chromiumOptions, puppeteerInstance });
  await mkdir(outDir, { recursive: true });
  for (const [i, spec] of BEAT_EXAMPLES.entries()) {
    if (only && !only.includes(spec.type)) continue;
    const output = path.join(outDir, `${spec.type}.png`);
    await renderStill({
      composition,
      serveUrl,
      frame: i * SLOT + frameInSlot,
      inputProps: {},
      output,
      chromiumOptions,
      puppeteerInstance,
      timeoutInMilliseconds: 120000,
    });
    console.log(output);
  }
} finally {
  await puppeteerInstance.close({ silent: true });
}
