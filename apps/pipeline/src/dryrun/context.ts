import path from "node:path";
import { fileURLToPath } from "node:url";
import type { HistoryRecord, QaReport, Script, ScriptLlm, Topic, VariationPlan, VideoProps } from "@pe/core";
import type { GateLogEntry } from "@pe/content/scriptLoop";
import type { StateStore } from "@pe/state";
import type { AudioStageResult, DryRunDeps, DryRunOptions } from "./types";

/** Repo root (apps/pipeline/src/dryrun -> ../../../..). */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

export interface DryRunFailure {
  reason: "reject" | "exhausted";
  gate: string;
  issue: string;
}

/**
 * Mutable state shared by every stage and gate of one dry run.
 * Later plans read and write `gateData` only through their own keys.
 */
export interface DryRunContext {
  opts: DryRunOptions;
  deps: DryRunDeps;
  runId: string;
  outDir: string;
  store: StateStore;
  topic: Topic;
  history: HistoryRecord[];
  plan: VariationPlan;
  llm?: ScriptLlm;
  script?: Script;
  gateLog: GateLogEntry[];
  attempts: number;
  gateData: { verifiedSources?: unknown; checker?: unknown; similarity?: unknown; variation?: unknown; lint?: unknown };
  audio?: AudioStageResult;
  props?: VideoProps;
  videoPath?: string;
  qa?: QaReport;
  metadata?: { title: string; description: string; hashtags: string[] };
  exitCode: number;
  cleared: boolean;
  failure?: DryRunFailure;
  stageMs: Record<string, number>;
  error?: string;
}

/**
 * A fresh context. `topic`, `plan`, `store`, `runId` and `outDir` are filled by the topic and
 * plan stages before any gate or later stage reads them.
 */
export function createContext(opts: DryRunOptions, deps: DryRunDeps): DryRunContext {
  return {
    opts,
    deps,
    runId: "",
    outDir: "",
    store: undefined as unknown as StateStore,
    topic: undefined as unknown as Topic,
    history: [],
    plan: undefined as unknown as VariationPlan,
    gateLog: [],
    attempts: 0,
    gateData: {},
    exitCode: 0,
    cleared: false,
    stageMs: {},
  };
}

export const log = (ctx: DryRunContext, msg: string): void => (ctx.deps.log ?? console.log)(`dry-run: ${msg}`);
