import { EdgeTtsProvider } from "./edgeTts";
import { FalElevenLabsProvider } from "./falElevenLabs";
import type { TtsProvider } from "./types";

export * from "./types";
export * from "./timing";
export { EdgeTtsProvider } from "./edgeTts";
export { FalElevenLabsProvider, DEFAULT_FAL_MODEL } from "./falElevenLabs";
export { synthesizeWithFallback } from "./fallback";
export { probeDurationMs } from "./probe";
export * from "./silence";
export * from "./snap";
export * from "./music";
export * from "./bed";
export * from "./mix";
export * from "./loudness";

const registry: Record<string, () => TtsProvider> = {
  "elevenlabs-fal": () => new FalElevenLabsProvider(),
  edge: () => new EdgeTtsProvider(),
};

/** D-07 swap point: provider lookup (pipeline uses synthesizeWithFallback on top of this). */
export function getTtsProvider(name: string = process.env.TTS_PROVIDER ?? "elevenlabs-fal"): TtsProvider {
  const make = Object.hasOwn(registry, name) ? registry[name] : undefined;
  if (!make) throw new Error(`Unknown TTS provider: ${name}`);
  return make();
}
