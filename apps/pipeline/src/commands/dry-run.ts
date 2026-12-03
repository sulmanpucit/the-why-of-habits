import { readFile } from "node:fs/promises";
import path from "node:path";
import type { LlmClient, VariationPlan } from "@pe/core";
import { parseArgs } from "../args";
import { REPO_ROOT } from "../dryrun/context";
import { OFFLINE_PLAN_PATH, OfflineLlm, offlineFetch } from "../dryrun/offline";
import { runDryRun } from "../dryrun/run";
import type { DryRunOptions } from "../dryrun/types";
import { EXIT_CODES } from "../dryrun/types";

// OPS-08: renders without publishing. This command never imports a publisher.

const USAGE =
  "Usage: dry-run [--topic slug] [--date YYYY-MM-DD] [--seed s] [--record] [--offline] " +
  "[--state-dir data] [--out-root out/dry-run] [--reuse runId] [--concurrency N]";

export async function run(args: string[]): Promise<void> {
  let a: Record<string, string>;
  try {
    a = parseArgs(args, { booleans: ["record", "offline"] });
  } catch (err) {
    console.error(`dry-run: ${err instanceof Error ? err.message : String(err)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const offline = a.offline === "true";

  // Live mode: check the key FIRST and touch nothing when it is missing (never print its value).
  if (!offline && !process.env.ANTHROPIC_API_KEY) {
    console.error(`dry-run: ANTHROPIC_API_KEY is not set (exit ${EXIT_CODES.config})`);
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

  const opts: DryRunOptions = {
    ...(a.topic !== undefined ? { topic: a.topic } : {}),
    date: a.date ?? new Date().toISOString().slice(0, 10),
    ...(a.seed !== undefined ? { seed: a.seed } : {}),
    record: a.record === "true",
    offline,
    stateDir: a["state-dir"] ?? "data",
    outRoot: a["out-root"] ?? "out/dry-run",
    concurrency: Number(a.concurrency ?? process.env.RENDER_CONCURRENCY ?? 2),
    ...(planOverride ? { planOverride } : {}),
    ...(a.reuse !== undefined ? { reuse: a.reuse } : {}),
  };

  const res = await runDryRun(opts, { llm, fetch: fetchFn });
  if (res.exitCode === 2) console.error(USAGE);
  console.log(`dry-run: ${res.runId || "-"} exit=${res.exitCode} cleared=${res.cleared} -> ${res.outDir || "-"}`);
  process.exitCode = res.exitCode;
}
