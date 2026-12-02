import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import pRetry from "p-retry";
import { probeDurationMs } from "./probe";
import { falCharsToTimings, validateTimings, type FalTimestampChunk } from "./timing";
import type { TtsInput, TtsProvider, TtsResult } from "./types";

export const DEFAULT_FAL_MODEL = "fal-ai/elevenlabs/tts/eleven-v3";

export interface FalElevenLabsOptions {
  /** Defaults to process.env.FAL_KEY. Never logged or included in errors. */
  apiKey?: string;
  fetchImpl?: typeof fetch;
  probe?: (file: string) => Promise<number>;
  retries?: number;
  minTimeoutMs?: number;
}

interface FalResponse {
  audio?: { url?: string };
  timestamps?: FalTimestampChunk[];
}

/** ElevenLabs via fal.ai (eleven-v3 has no speed param, so rate is "n/a"). */
export class FalElevenLabsProvider implements TtsProvider {
  readonly name = "elevenlabs-fal";
  readonly #apiKey: string | undefined;
  readonly #fetch: typeof fetch;
  readonly #probe: (file: string) => Promise<number>;
  readonly #retries: number;
  readonly #minTimeout: number;

  constructor(opts: FalElevenLabsOptions = {}) {
    this.#apiKey = "apiKey" in opts ? opts.apiKey : process.env.FAL_KEY;
    this.#fetch = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => globalThis.fetch(...a));
    this.#probe = opts.probe ?? probeDurationMs;
    this.#retries = opts.retries ?? 2;
    this.#minTimeout = opts.minTimeoutMs ?? 500;
  }

  async synthesize(input: TtsInput): Promise<TtsResult> {
    const apiKey = this.#apiKey;
    if (!apiKey) throw new Error("FAL_KEY not set");
    const model = input.model ?? DEFAULT_FAL_MODEL;
    await mkdir(input.outDir, { recursive: true });
    const audioPath = path.join(input.outDir, "narration.mp3");
    const wordsPath = path.join(input.outDir, "words.json");

    const data = await pRetry(
      async () => {
        const res = await this.#fetch(`https://fal.run/${model}`, {
          method: "POST",
          headers: { Authorization: `Key ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            text: input.text,
            voice: input.voice,
            stability: input.stability ?? 0.5,
            timestamps: true,
            apply_text_normalization: "auto",
          }),
        });
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          throw new Error(`fal ${res.status}: ${body.slice(0, 300)}`);
        }
        const json = (await res.json()) as FalResponse;
        const url = json.audio?.url;
        if (!url) throw new Error("fal response missing audio.url");
        if (!Array.isArray(json.timestamps) || json.timestamps.length === 0) {
          throw new Error("fal response missing timestamps");
        }
        const audio = await this.#fetch(url);
        if (!audio.ok) throw new Error(`fal audio download ${audio.status}`);
        await writeFile(audioPath, Buffer.from(await audio.arrayBuffer()));
        return json.timestamps;
      },
      { retries: this.#retries, minTimeout: this.#minTimeout },
    );

    const words = falCharsToTimings(data);
    const audioDurationMs = await this.#probe(audioPath);
    validateTimings(words, audioDurationMs);
    const rate = "n/a";
    await writeFile(
      wordsPath,
      JSON.stringify({ provider: this.name, voice: input.voice, rate, model, words }, null, 2),
    );
    return { audioPath, wordsPath, audioDurationMs, words, provider: this.name, voice: input.voice, rate, model };
  }
}
