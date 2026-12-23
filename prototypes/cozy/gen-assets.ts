/**
 * Cozy 3D-toy prototype (quick 261222-vc1): manifest-driven asset generator on fal.ai.
 *
 * Jobs (prototypes/cozy/manifest.json):
 *   t2i  -> fal-ai/nano-banana        (text to image)
 *   edit -> fal-ai/nano-banana/edit   (image + reference images -> image)
 *   tts  -> fal-ai/elevenlabs/tts/eleven-v3 (voice audition clips)
 *   rmbg -> fal-ai/birefnet           (background removal, transparent PNG)
 *
 * Run:  FAL_KEY=... pnpm tsx prototypes/cozy/gen-assets.ts <stage> [outDir]
 * Refs: "refs/x.png" resolves to prototypes/cozy/refs/x.png; "@id" resolves to an output of an
 *       earlier job in outDir. Jobs whose output already exists are skipped (idempotent).
 * FAL_KEY is only ever sent as the Authorization header; it is never logged.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface Job {
  id: string;
  stage: string;
  kind: "t2i" | "edit" | "tts" | "rmbg";
  prompt?: string;
  refs?: string[];
  aspect?: string;
  voice?: string;
  text?: string;
  stability?: number;
  /** overrides the manifest-wide style line */
  style?: string;
}
interface Manifest {
  style: string;
  jobs: Job[];
}

const here = path.dirname(fileURLToPath(import.meta.url));
const MODELS = {
  t2i: "fal-ai/nano-banana",
  edit: "fal-ai/nano-banana/edit",
  tts: "fal-ai/elevenlabs/tts/eleven-v3",
  rmbg: "fal-ai/birefnet",
} as const;

async function fal(model: string, body: unknown): Promise<any> {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("FAL_KEY not set");
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://fal.run/${model}`, {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.json();
    const text = (await res.text().catch(() => "")).slice(0, 400);
    if (attempt >= 3 || res.status < 500) throw new Error(`fal ${model} ${res.status}: ${text}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

async function download(url: string, file: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}

async function dataUri(file: string): Promise<string> {
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
  return `data:${mime};base64,${(await readFile(file)).toString("base64")}`;
}

function resolveRef(ref: string, outDir: string): string {
  if (ref.startsWith("@")) return path.join(outDir, `${ref.slice(1)}.png`);
  return path.join(here, ref);
}

async function main() {
  const stage = process.argv[2];
  const outDir = path.resolve(process.argv[3] ?? path.join(here, "out"));
  if (!stage) throw new Error("usage: gen-assets.ts <stage|all> [outDir]");
  const manifest = JSON.parse(await readFile(path.join(here, "manifest.json"), "utf8")) as Manifest;
  const jobs = manifest.jobs.filter((j) => stage === "all" || j.stage.split(",").includes(stage));
  await mkdir(outDir, { recursive: true });
  const log: { id: string; status: string; error?: string }[] = [];

  for (const job of jobs) {
    const file = path.join(outDir, `${job.id}.${job.kind === "tts" ? "mp3" : "png"}`);
    if (existsSync(file)) {
      log.push({ id: job.id, status: "skipped" });
      continue;
    }
    try {
      if (job.kind === "tts") {
        const r = await fal(MODELS.tts, { text: job.text, voice: job.voice, stability: job.stability ?? 0.5 });
        await download(r.audio.url, file);
      } else if (job.kind === "rmbg") {
        const r = await fal(MODELS.rmbg, { image_url: await dataUri(resolveRef(job.refs![0]!, outDir)), output_format: "png" });
        const url = r.image?.url ?? r.images?.[0]?.url;
        if (!url) throw new Error("no image in response");
        await download(url, file);
      } else {
        const prompt = `${job.prompt}\n\nStyle: ${job.style ?? manifest.style}`;
        const body: Record<string, unknown> = {
          prompt,
          num_images: 1,
          output_format: "png",
          aspect_ratio: job.aspect ?? "9:16",
        };
        if (job.kind === "edit") {
          body.image_urls = await Promise.all((job.refs ?? []).map((r) => dataUri(resolveRef(r, outDir))));
        }
        const r = await fal(MODELS[job.kind], body);
        const url = r.images?.[0]?.url;
        if (!url) throw new Error("no image in response");
        await download(url, file);
      }
      log.push({ id: job.id, status: "ok" });
      console.log(`ok   ${job.id}`);
    } catch (e) {
      const msg = String((e as Error).message ?? e).replaceAll(process.env.FAL_KEY ?? "\u0000", "***");
      log.push({ id: job.id, status: "error", error: msg });
      console.log(`FAIL ${job.id}: ${msg}`);
    }
  }
  await writeFile(path.join(outDir, `log-${stage}.json`), JSON.stringify(log, null, 2));
  const failed = log.filter((l) => l.status === "error").length;
  console.log(`${jobs.length} jobs, ${failed} failed`);
  if (failed === jobs.length && jobs.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(String(e?.message ?? e).replaceAll(process.env.FAL_KEY ?? "\u0000", "***"));
  process.exit(1);
});
