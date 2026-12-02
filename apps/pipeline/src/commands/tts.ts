import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { synthesizeWithFallback } from "@pe/audio";
import { ScriptSchema } from "@pe/core";
import { parseArgs } from "../args";

export async function run(args: string[]): Promise<void> {
  const a = parseArgs(args);
  if (!a.script || !a["out-dir"]) throw new Error("Usage: tts --script <path> --out-dir <dir>");
  const script = ScriptSchema.parse(JSON.parse(await readFile(a.script, "utf8")));
  const text = script.scenes.map((s) => s.narration.trim()).join(" ");
  const outDir = path.resolve(a["out-dir"]);
  await mkdir(outDir, { recursive: true });
  const res = await synthesizeWithFallback({
    text,
    outDir,
    tts: script.tts,
    edge: { voice: script.voice, rate: script.rate },
  });
  const dest = path.join(outDir, "script.json");
  if (path.resolve(a.script) !== dest) await copyFile(a.script, dest);
  console.log(
    `tts: provider=${res.provider} voice=${res.voice} rate=${res.rate}` +
      `${res.model ? ` model=${res.model}` : ""}${res.fallbackFrom ? ` fallbackFrom=${res.fallbackFrom}` : ""}` +
      ` words=${res.words.length} duration=${(res.audioDurationMs / 1000).toFixed(1)}s`,
  );
}
