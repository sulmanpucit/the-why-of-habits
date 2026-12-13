import { mkdir } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_PLAN, HistoryRecordSchema, RunRecordSchema } from "@pe/core";
import type { HistoryRecord, RecordIntent, RunRecord } from "@pe/core";
import { makeRunId, writeArtifact, writeSummary } from "./artifacts";
import type { DryRunContext } from "./context";
import { createContext, log } from "./context";
import { scriptBeatTypes } from "./gates/variation";
import { audioStage, redactSecrets } from "./stages/audio";
import { metadataStage } from "./stages/metadata";
import { planStage } from "./stages/plan";
import { qaStage } from "./stages/qa";
import { renderStage } from "./stages/render";
import { scriptStage } from "./stages/script";
import { topicStage } from "./stages/topic";
import type { DryRunDeps, DryRunOptions, DryRunResult } from "./types";

// OPS-08: this module and everything it imports must never reach a publisher.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9-]+$/;
export const USAGE_EXIT = 2;

/** Returns a usage error message, or null when the options are valid. */
export function validateOptions(opts: DryRunOptions): string | null {
  if (!DATE_RE.test(opts.date) || Number.isNaN(Date.parse(opts.date))) return `invalid --date: ${opts.date}`;
  if (opts.topic !== undefined && !SLUG_RE.test(opts.topic)) return `invalid --topic: ${opts.topic}`;
  if (!Number.isInteger(opts.concurrency) || opts.concurrency < 1) return `invalid --concurrency: ${opts.concurrency}`;
  if (opts.reuse !== undefined && !SLUG_RE.test(opts.reuse)) return `invalid --reuse: ${opts.reuse}`;
  if (opts.offline && opts.record) return "--offline cannot be combined with --record (offline runs never touch state)";
  if (opts.recordMode === "defer" && opts.record) return "--record-mode defer cannot be combined with --record";
  if (!opts.stateDir || !opts.outRoot) return "--state-dir and --out-root are required";
  return null;
}

async function timed(ctx: DryRunContext, name: string, fn: () => Promise<void>): Promise<void> {
  const t0 = Date.now();
  try {
    await fn();
  } finally {
    ctx.stageMs[name] = Date.now() - t0;
  }
}

const planField = (ctx: DryRunContext, key: string): string => {
  const v = (ctx.plan as Record<string, unknown> | undefined)?.[key];
  return typeof v === "string" ? v : "unknown";
};

function scriptText(ctx: DryRunContext): string {
  return (ctx.script?.scenes ?? []).map((s) => s.narration.trim()).join(" ");
}

export function buildRunRecord(ctx: DryRunContext): RunRecord {
  const plan = ctx.plan ?? { ...DEFAULT_PLAN, seed: ctx.opts.seed ?? ctx.opts.date };
  const a = ctx.audio;
  return RunRecordSchema.parse({
    runId: ctx.runId,
    date: ctx.opts.date,
    slug: ctx.topic?.slug ?? ctx.opts.topic ?? "none",
    title: ctx.topic?.title ?? "",
    series: ctx.topic?.series ?? "",
    mode: "dry",
    offline: ctx.opts.offline,
    record: ctx.opts.record,
    seed: plan.seed,
    plan,
    attempts: ctx.attempts,
    gateLog: ctx.gateLog,
    voice: a?.voice ?? "none",
    provider: a?.provider ?? "none",
    ...(a?.model ? { model: a.model } : {}),
    ...(a?.fallbackFrom ? { fallbackFrom: a.fallbackFrom } : {}),
    ...(a?.fallbackReason ? { fallbackReason: redactSecrets(a.fallbackReason) } : {}),
    musicTrack: a?.musicTrack ?? plan.musicTrack,
    exitCode: ctx.exitCode,
    cleared: ctx.cleared,
    qaPassed: ctx.qa?.passed ?? false,
    stageMs: ctx.stageMs,
    ...(ctx.error ? { error: ctx.error } : {}),
  });
}

/**
 * History record for a cleared, recorded run: every variation axis the next plan rotates against
 * (plan 02-11). No palette or sceneTypes: neon is fixed (D-04) and beats replaced scenes.
 */
export function toHistoryRecord(ctx: DryRunContext): HistoryRecord {
  const a = ctx.audio!;
  return HistoryRecordSchema.parse({
    runId: ctx.runId,
    date: ctx.opts.date,
    slug: ctx.topic.slug,
    conceptKey: ctx.topic.conceptKey,
    concept: ctx.topic.concept,
    series: ctx.topic.series,
    family: ctx.topic.family,
    mode: "dry",
    cleared: ctx.cleared,
    archetype: planField(ctx, "archetype"),
    hookPattern: planField(ctx, "hookPattern"),
    layout: planField(ctx, "layout"),
    accent: ctx.plan.accent,
    beatTypes: scriptBeatTypes(ctx.script),
    pacingBeats: ctx.plan.pacing.beats,
    loop: ctx.plan.loop,
    musicTrack: a.musicTrack,
    voice: a.voice,
    provider: a.provider,
    ...(a.fallbackFrom ? { fallbackFrom: a.fallbackFrom } : {}),
    scriptText: scriptText(ctx),
  });
}

/** --record semantics (R-4): only cleared runs append history; hard rejects and exhaustion are recorded distinctly. */
async function applyRecord(ctx: DryRunContext): Promise<void> {
  if (!ctx.opts.record || !ctx.topic || !ctx.store) return;
  const slug = ctx.topic.slug;
  if (ctx.cleared) {
    await ctx.store.appendHistory(toHistoryRecord(ctx));
    await ctx.store.markTopic(slug, "used", { date: ctx.opts.date });
    log(ctx, `recorded: history appended, ${slug} marked used`);
  } else if (ctx.failure?.reason === "reject") {
    await ctx.store.markTopic(slug, "rejected", { reason: `factcheck-reject: ${ctx.failure.issue}` });
    log(ctx, `recorded: ${slug} rejected`);
  } else if (ctx.failure?.reason === "exhausted") {
    await ctx.store.recordFailure(slug, { date: ctx.opts.date, reason: `${ctx.failure.gate}: ${ctx.failure.issue}` });
    log(ctx, `recorded: ${slug} failure (stays queued)`);
  }
}

/** Defer mode: describe what --record would have done, without touching state (D-10). */
function buildIntent(ctx: DryRunContext): RecordIntent {
  if (!ctx.topic) return { kind: "none" };
  const slug = ctx.topic.slug;
  if (ctx.cleared) {
    return { kind: "success", slug, date: ctx.opts.date, historyRecord: toHistoryRecord(ctx) };
  }
  if (ctx.failure?.reason === "reject") {
    return { kind: "rejected", slug, reason: redactSecrets(`factcheck-reject: ${ctx.failure.issue}`) };
  }
  if (ctx.failure?.reason === "exhausted") {
    return {
      kind: "failure",
      slug,
      date: ctx.opts.date,
      reason: redactSecrets(`${ctx.failure.gate}: ${ctx.failure.issue}`),
    };
  }
  return { kind: "none" };
}

async function allocateOutDir(ctx: DryRunContext): Promise<void> {
  if (ctx.outDir) return;
  const slug = ctx.topic?.slug ?? ctx.opts.topic ?? "no-topic";
  ctx.runId = makeRunId(ctx.opts.date, slug, ctx.opts.seed, ctx.opts.outRoot);
  ctx.outDir = path.resolve(ctx.opts.outRoot, ctx.runId);
  await mkdir(ctx.outDir, { recursive: true });
}

async function runStages(ctx: DryRunContext): Promise<void> {
  await timed(ctx, "topic", () => topicStage(ctx));
  await allocateOutDir(ctx);
  if (ctx.exitCode !== 0) return;
  await timed(ctx, "plan", () => planStage(ctx));
  await timed(ctx, "script", () => scriptStage(ctx));
  if (ctx.exitCode !== 0) return;
  await timed(ctx, "audio", () => audioStage(ctx));
  if (ctx.exitCode !== 0) return;
  await timed(ctx, "render", () => renderStage(ctx));
  await timed(ctx, "qa", () => qaStage(ctx, () => buildRunRecord(ctx)));
  // Metadata still runs after a QA failure so the owner can review the whole package.
  await timed(ctx, "metadata", () => metadataStage(ctx));
}

export async function runDryRun(opts: DryRunOptions, deps: DryRunDeps): Promise<DryRunResult> {
  const ctx = createContext(opts, deps);
  const usage = validateOptions(opts);
  if (usage) {
    log(ctx, `usage error: ${usage}`);
    return { exitCode: USAGE_EXIT, runId: "", outDir: "", cleared: false };
  }

  try {
    await runStages(ctx);
  } catch (err) {
    ctx.exitCode = 1;
    ctx.error = redactSecrets(err instanceof Error ? err.message : String(err));
    log(ctx, `error: ${ctx.error}`);
  }
  // T-02-06-4: cleared only for exit 0 and never offline.
  ctx.cleared = ctx.exitCode === 0 && !opts.offline;

  let recordIntent: RecordIntent | undefined;
  if (opts.recordMode === "defer") {
    try {
      recordIntent = buildIntent(ctx);
    } catch (err) {
      ctx.exitCode = 1;
      ctx.cleared = false;
      ctx.error = `record intent failed: ${redactSecrets(err instanceof Error ? err.message : String(err))}`;
      log(ctx, ctx.error);
    }
  } else if (ctx.exitCode !== 1) {
    try {
      await applyRecord(ctx);
    } catch (err) {
      ctx.exitCode = 1;
      ctx.cleared = false;
      ctx.error = `record failed: ${redactSecrets(err instanceof Error ? err.message : String(err))}`;
      log(ctx, ctx.error);
    }
  }

  try {
    await allocateOutDir(ctx);
    let record: RunRecord | Record<string, unknown>;
    try {
      record = buildRunRecord(ctx);
    } catch (err) {
      record = { runId: ctx.runId, exitCode: ctx.exitCode, cleared: ctx.cleared, error: ctx.error ?? String(err) };
    }
    await writeArtifact(ctx, "run.json", record);
    if (recordIntent?.kind === "success" && ctx.cleared) await writeArtifact(ctx, "success-record.json", recordIntent);
    await writeSummary(ctx);
  } catch (err) {
    ctx.exitCode = ctx.exitCode === 0 ? 1 : ctx.exitCode;
    ctx.cleared = false;
    ctx.error = redactSecrets(err instanceof Error ? err.message : String(err));
    log(ctx, `error while writing results: ${ctx.error}`);
  }

  log(ctx, `${ctx.runId} exit=${ctx.exitCode} cleared=${ctx.cleared}`);
  return {
    exitCode: ctx.exitCode,
    runId: ctx.runId,
    outDir: ctx.outDir,
    cleared: ctx.cleared,
    ...(recordIntent ? { recordIntent: ctx.cleared || recordIntent.kind !== "success" ? recordIntent : { kind: "none" as const } } : {}),
  };
}
