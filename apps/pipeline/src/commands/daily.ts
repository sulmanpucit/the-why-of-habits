import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { OpsResultSchema, RunManifestSchema } from "@pe/core";
import type { LlmClient, RecordIntent, RunManifest, VariationPlan } from "@pe/core";
import { FileStateStore, applyIntent, countUsableTopics, pendingSlugs, writeManifest } from "@pe/state";
import { parseArgs } from "../args";
import { appendSummary, setOutput } from "../ops/ghOutput";
import { makePersist } from "../ops/persist";
import { REPO_ROOT } from "../dryrun/context";
import { OFFLINE_PLAN_PATH, OfflineLlm, offlineFetch } from "../dryrun/offline";
import { runDryRun } from "../dryrun/run";
import { redactSecrets } from "../dryrun/stages/audio";
import type { DryRunDeps, DryRunOptions } from "../dryrun/types";
import { EXIT_CODES, EXIT_NAMES } from "../dryrun/types";

// OPS-08: renders without publishing. This command never imports a publisher.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ROLLOVER_CODES = new Set<number>([EXIT_CODES.factcheck, EXIT_CODES.similarity, EXIT_CODES.qa]);
const HARD_CAP = 3;

const USAGE =
  "Usage: daily [--date YYYY-MM-DD] [--state-dir data] [--out-root out/daily] [--mode dry|live] " +
  "[--render-run-id N] [--max-topics 1..3] [--result path] [--offline] [--concurrency N] [--state-push]";

export interface DailyOptions {
  date: string;
  stateDir: string;
  outRoot: string;
  mode: "dry" | "live";
  renderRunId?: string;
  /** Default 3, hard cap 3 (D-05). */
  maxTopics?: number;
  offline: boolean;
  concurrency: number;
  resultPath?: string;
  /** Test/offline hook: forwarded to every dry run. */
  planOverride?: Partial<VariationPlan>;
}

export type DailyDeps = DryRunDeps & {
  persist?: (message: string, mutate: (stateDir: string) => Promise<void>) => Promise<void>;
};

export interface DailyResult {
  exitCode: number;
  exitName: string;
  cleared: boolean;
  clearedRunId?: string;
  clearedOutDir?: string;
  slug?: string;
  usableTopics: number;
  manifest: RunManifest;
}

async function readRunJson(outDir: string): Promise<Record<string, unknown>> {
  if (!outDir) return {};
  const file = path.join(outDir, "run.json");
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
  } catch {
    return {};
  }
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v.length > 0 ? v : undefined);

export async function runDaily(opts: DailyOptions, deps: DailyDeps): Promise<DailyResult> {
  if (!DATE_RE.test(opts.date) || Number.isNaN(Date.parse(opts.date))) throw new Error(`invalid date: ${opts.date}`);
  if (opts.mode !== "dry" && opts.mode !== "live") throw new Error(`invalid mode: ${String(opts.mode)}`);
  if (opts.renderRunId !== undefined && !/^\d+$/.test(opts.renderRunId)) {
    throw new Error(`invalid render run id: ${opts.renderRunId}`);
  }
  const maxTopics = opts.maxTopics ?? HARD_CAP;
  if (!Number.isInteger(maxTopics) || maxTopics < 1 || maxTopics > HARD_CAP) {
    throw new Error(`invalid max topics: ${maxTopics}`);
  }
  const persist = deps.persist ?? (async (_msg: string, mutate: (d: string) => Promise<void>) => mutate(opts.stateDir));
  const { persist: _ignored, ...dryDeps } = deps;
  const log = deps.log ?? console.log;

  const base = {
    version: 1 as const,
    date: opts.date,
    mode: opts.mode,
    ...(opts.renderRunId ? { renderRunId: opts.renderRunId } : {}),
  };
  const attempts: RunManifest["topicAttempts"] = [];
  const save = async (m: RunManifest): Promise<RunManifest> => {
    const parsed = RunManifestSchema.parse({ ...m, updatedAt: new Date().toISOString() });
    await persist(`state: run manifest ${opts.date}`, (dir) => writeManifest(dir, parsed));
    return parsed;
  };

  await save({ ...base, status: "rendering", topicAttempts: [], cleared: false, updatedAt: "" });

  const exclude = await pendingSlugs(opts.stateDir, opts.date);
  let last = { exitCode: 1, cleared: false, outDir: "", runId: "" };
  let lastReason: string | undefined;

  for (let i = 0; i < maxTopics; i++) {
    const dryOpts: DryRunOptions = {
      date: opts.date,
      stateDir: opts.stateDir,
      outRoot: opts.outRoot,
      offline: opts.offline,
      concurrency: opts.concurrency,
      record: false,
      recordMode: "defer",
      excludeSlugs: exclude,
      ...(opts.planOverride ? { planOverride: opts.planOverride } : {}),
    };
    const res = await runDryRun(dryOpts, dryDeps);
    const run = await readRunJson(res.outDir);
    const intent: RecordIntent | undefined = res.recordIntent;
    const slug = str(run.slug) ?? (intent && "slug" in intent ? intent.slug : undefined) ?? "none";
    attempts.push({
      slug,
      runId: res.runId || "none",
      exitCode: res.exitCode,
      exitName: EXIT_NAMES[res.exitCode] ?? "unknown",
    });
    last = { exitCode: res.exitCode, cleared: res.cleared, outDir: res.outDir, runId: res.runId };
    lastReason = str(run.error);

    // Persist a failed topic immediately so a crash mid-loop never re-picks it (D-05).
    if (intent && (intent.kind === "failure" || intent.kind === "rejected")) {
      lastReason = intent.reason;
      await persist(`state: record ${slug} failure`, (dir) => applyIntent(new FileStateStore(dir), intent));
      // Same-run safety: never re-pick this slug even if persist is eventually-consistent.
      exclude.push(slug);
    }

    if (res.exitCode === 0) break;
    if (!ROLLOVER_CODES.has(res.exitCode)) break; // 13 voices, 14 config, 15 noTopic, 1, 2: no rollover
  }

  const store = new FileStateStore(opts.stateDir);
  const usableTopics = countUsableTopics(
    await store.loadTopics(),
    await store.loadHistory(),
    opts.date,
    new Set(exclude),
  );

  const finalRun = await readRunJson(last.outDir);
  const succeeded = last.exitCode === 0 && (last.cleared || opts.offline);
  let status: RunManifest["status"];
  if (succeeded) status = opts.mode === "dry" || !last.cleared ? "dry-complete" : "rendered";
  else if (attempts.length === maxTopics && attempts.every((a) => ROLLOVER_CODES.has(a.exitCode))) status = "exhausted";
  else status = "failed";

  const slug = succeeded ? attempts[attempts.length - 1].slug : undefined;
  const manifest = await save({
    ...base,
    status,
    topicAttempts: attempts,
    cleared: last.cleared,
    ...(last.cleared ? { clearedRunId: last.runId, artifactName: `daily-${opts.date}` } : {}),
    ...(slug ? { slug } : {}),
    ...(succeeded && str(finalRun.voice) ? { voice: str(finalRun.voice) } : {}),
    ...(succeeded && str(finalRun.provider) ? { provider: str(finalRun.provider) } : {}),
    usableTopics,
    updatedAt: "",
  });

  const exitName = EXIT_NAMES[last.exitCode] ?? "unknown";
  const resultPath = opts.resultPath ?? path.join("out", "ops", "render.json");
  const reason = lastReason ? redactSecrets(lastReason).replace(/\s+/g, " ").trim().slice(0, 300) : undefined;
  const opsResult = OpsResultSchema.parse({
    job: "render",
    date: opts.date,
    exitCode: last.exitCode,
    exitName,
    ...(slug ? { slug } : {}),
    ...(reason ? { reason } : {}),
  });
  await mkdir(path.dirname(path.resolve(resultPath)), { recursive: true });
  await writeFile(resultPath, JSON.stringify(opsResult, null, 2) + "\n");

  log(`daily: ${opts.date} exit=${last.exitCode}(${exitName}) attempts=${attempts.length} usable=${usableTopics}`);
  return {
    exitCode: last.exitCode,
    exitName,
    cleared: last.cleared,
    ...(last.cleared ? { clearedRunId: last.runId, clearedOutDir: last.outDir } : {}),
    ...(slug ? { slug } : {}),
    usableTopics,
    manifest,
  };
}

export async function run(args: string[]): Promise<void> {
  let a: Record<string, string>;
  try {
    a = parseArgs(args, { booleans: ["offline", "state-push"] });
  } catch (err) {
    console.error(`daily: ${err instanceof Error ? err.message : String(err)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const offline = a.offline === "true";
  if (!offline && !process.env.ANTHROPIC_API_KEY) {
    console.error(`daily: ANTHROPIC_API_KEY is not set (exit ${EXIT_CODES.config})`);
    process.exitCode = EXIT_CODES.config;
    return;
  }

  let planOverride: Partial<VariationPlan> | undefined;
  let llm: LlmClient;
  let fetchFn: typeof fetch;
  if (offline) {
    planOverride = JSON.parse(await readFile(path.join(REPO_ROOT, OFFLINE_PLAN_PATH), "utf8"));
    llm = new OfflineLlm();
    fetchFn = offlineFetch;
  } else {
    const { AnthropicLlmClient } = await import("@pe/content/llm");
    llm = new AnthropicLlmClient();
    fetchFn = globalThis.fetch;
  }

  const outRoot = a["out-root"] ?? "out/daily";
  const opts: DailyOptions = {
    date: a.date ?? new Date().toISOString().slice(0, 10),
    stateDir: a["state-dir"] ?? "data",
    outRoot,
    mode: (a.mode ?? "dry") as "dry" | "live",
    ...(a["render-run-id"] !== undefined ? { renderRunId: a["render-run-id"] } : {}),
    maxTopics: Number(a["max-topics"] ?? HARD_CAP),
    offline,
    concurrency: Number(a.concurrency ?? process.env.RENDER_CONCURRENCY ?? 2),
    ...(a.result !== undefined ? { resultPath: a.result } : {}),
    ...(planOverride ? { planOverride } : {}),
  };

  let res: DailyResult;
  try {
    const persist = makePersist(opts.stateDir, a["state-push"] === "true");
    res = await runDaily(opts, { llm, fetch: fetchFn, persist });
  } catch (err) {
    console.error(`daily: ${redactSecrets(err instanceof Error ? err.message : String(err))}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  await mkdir(path.resolve(outRoot), { recursive: true });
  await writeFile(path.join(outRoot, "daily-result.json"), JSON.stringify(res, null, 2) + "\n");
  console.log(
    `daily: ${opts.date} exit=${res.exitCode}(${res.exitName}) cleared=${res.cleared} ` +
      `attempts=${res.manifest.topicAttempts.length} usable=${res.usableTopics}`,
  );
  setOutput("cleared", String(res.cleared));
  setOutput("cleared_dir", res.clearedOutDir ?? "");
  setOutput("usable_topics", String(res.usableTopics));
  setOutput("exit_name", res.exitName);
  setOutput("slug", res.slug ?? "");
  appendSummary(summaryMarkdown(opts, res));
  process.exitCode = res.exitCode;
}

function summaryMarkdown(opts: DailyOptions, res: DailyResult): string {
  const m = res.manifest;
  const attempts = m.topicAttempts.map((t) => `${t.slug} (${t.exitName})`).join(", ") || "none";
  const cell = (v: string | undefined): string => (v ? v.replace(/[|\r\n]/g, " ") : "-");
  return [
    "### Daily render",
    "",
    "| Field | Value |",
    "| --- | --- |",
    `| Date | ${opts.date} |`,
    `| Mode | ${opts.mode} |`,
    `| Attempts | ${cell(attempts)} |`,
    `| Cleared run | ${cell(res.clearedRunId)} |`,
    `| Voice / provider | ${cell(m.voice)} / ${cell(m.provider)} |`,
    `| Usable topics | ${res.usableTopics} |`,
    "",
  ].join("\n");
}
