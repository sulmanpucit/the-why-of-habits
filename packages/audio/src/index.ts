import { EdgeTtsProvider } from "./edgeTts";
import type { TtsProvider } from "./types";

export * from "./types";
export * from "./timing";
export { EdgeTtsProvider } from "./edgeTts";
export { probeDurationMs } from "./probe";

const registry: Record<string, () => TtsProvider> = {
  edge: () => new EdgeTtsProvider(),
};

/** D-07 swap point: the only path to TTS. */
export function getTtsProvider(name: string = process.env.TTS_PROVIDER ?? "edge"): TtsProvider {
  const make = Object.hasOwn(registry, name) ? registry[name] : undefined;
  if (!make) throw new Error(`Unknown TTS provider: ${name}`);
  return make();
}
