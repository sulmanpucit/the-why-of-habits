import { readFile, writeFile } from "node:fs/promises";
import { EdgeTtsProvider } from "./edgeTts";
import { FalElevenLabsProvider } from "./falElevenLabs";
import type { TtsProvider, TtsResult } from "./types";

export interface SynthesizeWithFallbackOptions {
  text: string;
  outDir: string;
  tts: { provider: "elevenlabs-fal" | "edge"; voice: string; model: string; stability: number };
  edge: { voice: string; rate: string };
  env?: NodeJS.ProcessEnv;
  providers?: { fal?: TtsProvider; edge?: TtsProvider };
  log?: (msg: string) => void;
}

/** Primary ElevenLabs (fal) with automatic edge-tts fallback; fallback is recorded in words.json. */
export async function synthesizeWithFallback(opts: SynthesizeWithFallbackOptions): Promise<TtsResult> {
  const env = opts.env ?? process.env;
  const log = opts.log ?? ((m: string) => console.warn(m));
  const edge = opts.providers?.edge ?? new EdgeTtsProvider();
  const runEdge = () =>
    edge.synthesize({ text: opts.text, voice: opts.edge.voice, rate: opts.edge.rate, outDir: opts.outDir });

  if (opts.tts.provider === "edge" || env.TTS_PROVIDER === "edge") return runEdge();

  let reason: string;
  if (!env.FAL_KEY) {
    reason = "FAL_KEY not set";
  } else {
    const fal = opts.providers?.fal ?? new FalElevenLabsProvider({ apiKey: env.FAL_KEY });
    try {
      return await fal.synthesize({
        text: opts.text,
        voice: opts.tts.voice,
        rate: "n/a",
        outDir: opts.outDir,
        model: opts.tts.model,
        stability: opts.tts.stability,
      });
    } catch (err) {
      reason = err instanceof Error ? err.message : String(err);
      if (env.FAL_KEY && reason.includes(env.FAL_KEY)) reason = reason.replaceAll(env.FAL_KEY, "***");
    }
  }

  log(`tts: elevenlabs-fal unavailable (${reason}); falling back to edge ${opts.edge.voice} ${opts.edge.rate}`);
  const res = await runEdge();
  const words = JSON.parse(await readFile(res.wordsPath, "utf8"));
  await writeFile(
    res.wordsPath,
    JSON.stringify({ ...words, fallbackFrom: "elevenlabs-fal", fallbackReason: reason }, null, 2),
  );
  return { ...res, fallbackFrom: "elevenlabs-fal", fallbackReason: reason };
}
