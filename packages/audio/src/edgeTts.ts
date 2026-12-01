import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pRetry from "p-retry";
import { probeDurationMs } from "./probe";
import { edgeWordsToTimings, validateTimings, type EdgeWordBoundary } from "./timing";
import type { TtsProvider, TtsResult } from "./types";

const here = path.dirname(fileURLToPath(import.meta.url));
const audioPkg = path.resolve(here, "..");
const repoRoot = path.resolve(audioPkg, "..", "..");
const helper = path.join(audioPkg, "python", "edge_tts_cli.py");

function resolvePython(): string {
  if (process.env.PE_PYTHON) return process.env.PE_PYTHON;
  for (const dir of [path.join(repoRoot, ".venv"), path.join(audioPkg, ".venv")]) {
    const py = path.join(dir, "bin", "python");
    if (existsSync(py)) return py;
  }
  return "python3";
}

function runHelper(request: object): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(resolvePython(), [helper], { stdio: ["pipe", "inherit", "pipe"] });
    let err = "";
    p.stderr!.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`edge_tts_cli.py exit ${code}: ${err.slice(-800)}`))));
    p.stdin!.end(JSON.stringify(request));
  });
}

export class EdgeTtsProvider implements TtsProvider {
  readonly name = "edge";

  async synthesize(input: { text: string; voice: string; rate: string; outDir: string }): Promise<TtsResult> {
    await mkdir(input.outDir, { recursive: true });
    const audioPath = path.join(input.outDir, "narration.mp3");
    const rawPath = path.join(input.outDir, "words.raw.json");
    const wordsPath = path.join(input.outDir, "words.json");

    await pRetry(
      () => runHelper({ text: input.text, voice: input.voice, rate: input.rate, mp3: audioPath, json: rawPath }),
      { retries: 2 },
    );

    const raw = JSON.parse(await readFile(rawPath, "utf8")) as EdgeWordBoundary[];
    const words = edgeWordsToTimings(raw);
    const audioDurationMs = await probeDurationMs(audioPath);
    validateTimings(words, audioDurationMs);

    await writeFile(
      wordsPath,
      JSON.stringify({ provider: this.name, voice: input.voice, rate: input.rate, words }, null, 2),
    );
    const { rm } = await import("node:fs/promises");
    await rm(rawPath, { force: true });
    return { audioPath, wordsPath, audioDurationMs, words, provider: this.name, voice: input.voice, rate: input.rate };
  }
}
