import type { LlmClient, QaReport, RecordIntent, RunRecord, VariationPlan, VideoProps, WordTiming } from "@pe/core";

export const EXIT_CODES = {
  ok: 0,
  factcheck: 10,
  similarity: 11,
  qa: 12,
  voices: 13,
  config: 14,
  noTopic: 15,
  tokenDead: 16,
  publishFailed: 17,
  verifyFailed: 18,
  statePush: 19,
} as const;

/** Exit code -> name (alerts, manifests, ops results). */
export const EXIT_NAMES: Record<number, string> = {
  ...Object.fromEntries(Object.entries(EXIT_CODES).map(([k, v]) => [v, k])),
  1: "error",
  2: "usage",
};

export interface DryRunOptions {
  topic?: string;
  /** YYYY-MM-DD */
  date: string;
  seed?: string;
  record: boolean;
  stateDir: string;
  outRoot: string;
  offline: boolean;
  concurrency: number;
  planOverride?: Partial<VariationPlan>;
  reuse?: string;
  /** Committed citation cache (default data/citation-cache.json); overlaid by <stateDir>/citation-cache.json. */
  citationCachePath?: string;
  /** "defer": never touch state; return a RecordIntent (and write success-record.json when cleared). Default "apply". */
  recordMode?: "apply" | "defer";
  /** Slugs auto-selection must skip (explicit --topic bypasses). */
  excludeSlugs?: string[];
}

export interface AudioStageInput {
  text: string;
  scriptTokenCount: number;
  outDir: string;
  seed: string;
  musicTrack: string;
  offline: boolean;
}

export interface AudioStageResult {
  narrationPath: string;
  words: WordTiming[];
  audioDurationMs: number;
  mixPath: string;
  mixDurationMs: number;
  provider: string;
  voice: string;
  model?: string;
  fallbackFrom?: string;
  fallbackReason?: string;
  musicTrack: string;
  loudness: { integratedLufs: number; truePeakDb: number } | null;
  sync: { ok: boolean; snapped: number; issues: string[] };
  /** Leading silence removed before timing snap (SCRIPT-03); optional for injected test stages. */
  trimmedMs?: number;
}

/** An audio stage that cannot produce any voice throws an Error whose `name` is "TtsUnavailableError". */
export type AudioStageFn = (input: AudioStageInput) => Promise<AudioStageResult>;

export type RenderFn = (
  props: VideoProps,
  opts: { publicDir: string; out: string; concurrency: number },
) => Promise<void | { captionMeasure?: unknown }>;

export type QaFn = (input: {
  videoPath: string;
  props: VideoProps;
  mixPath: string;
  run: RunRecord;
}) => Promise<QaReport>;

export interface DryRunDeps {
  llm: LlmClient;
  fetch: typeof fetch;
  audio?: AudioStageFn;
  render?: RenderFn;
  qa?: QaFn;
  log?: (msg: string) => void;
}

export interface DryRunResult {
  exitCode: number;
  runId: string;
  outDir: string;
  cleared: boolean;
  recordIntent?: RecordIntent;
}
