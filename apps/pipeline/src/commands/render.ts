import { copyFile, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { probeDurationMs } from "@pe/audio";
import { buildVideoProps, ScriptSchema, WordsFileSchema } from "@pe/core";
import { renderShort } from "@pe/render";
import { parseArgs } from "../args";

export async function run(args: string[]): Promise<void> {
  const a = parseArgs(args);
  if (!a.dir || !a.out) throw new Error("Usage: render --dir <dir> --out <mp4> [--audio <file>] [--words <file>] [--concurrency N]");
  const concurrency = Number(a.concurrency ?? process.env.RENDER_CONCURRENCY ?? 2);
  const dir = path.resolve(a.dir);
  const out = path.resolve(a.out);
  const script = ScriptSchema.parse(JSON.parse(await readFile(path.join(dir, "script.json"), "utf8")));
  const wordsFile = WordsFileSchema.parse(JSON.parse(await readFile(a.words ? path.resolve(a.words) : path.join(dir, "words.json"), "utf8")));
  const audio = a.audio ? path.resolve(a.audio) : path.join(dir, "narration.mp3");
  const audioName = path.basename(audio);
  const durationMs = await probeDurationMs(audio);
  const props = { ...buildVideoProps(script, wordsFile.words, durationMs), audioFile: audioName };

  const outDir = path.dirname(out);
  await mkdir(outDir, { recursive: true });
  const publicDir = await mkdtemp(path.join(outDir, "public-"));
  await copyFile(audio, path.join(publicDir, audioName));
  await writeFile(out.replace(/\.mp4$/, "") + ".props.json", JSON.stringify(props, null, 2));

  const t0 = Date.now();
  await renderShort(props, { publicDir, out, concurrency });
  console.log(`render: ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s (concurrency ${concurrency})`);
}
