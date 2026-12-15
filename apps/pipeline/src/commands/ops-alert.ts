import { readFile } from "node:fs/promises";
import { OpsResultSchema } from "@pe/core";
import type { OpsResult } from "@pe/core";
import { parseArgs } from "../args";
import { redactSecrets } from "../dryrun/stages/audio";
import { EXIT_CODES } from "../dryrun/types";
import { pingHc } from "../ops/healthchecks";
import { sendTelegramMessage } from "../ops/telegram";
import { LABELS, buildIssueBody, closeIssues, defaultGh, openOnce, runUrlFromEnv, upsertIssue } from "../ops/issues";
import type { GhRunner } from "../ops/issues";

const JOBS = OpsResultSchema.shape.job.options as readonly string[];
const USAGE =
  "Usage: pipeline ops-alert failure --job <job> --result <file> [--label <label>] | resolve [--labels a,b] | ping-success | low-backlog --count <n> [--threshold 14]";

export interface AlertDeps {
  gh: GhRunner;
  fetchFn?: typeof fetch;
  env?: NodeJS.ProcessEnv;
  sleepMs?: number;
}

function errText(e: unknown): string {
  return redactSecrets(e instanceof Error ? e.message : String(e));
}

async function readResult(file: string | undefined, job: string): Promise<OpsResult> {
  try {
    if (!file) throw new Error("no result file");
    return OpsResultSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch {
    return OpsResultSchema.parse({
      job,
      date: new Date().toISOString().slice(0, 10),
      exitCode: 1,
      exitName: "unknown",
      reason: "job ended before writing a result",
    });
  }
}

export async function failure(a: Record<string, string>, deps: AlertDeps): Promise<void> {
  const env = deps.env ?? process.env;
  const job = a.job ?? "";
  if (!JOBS.includes(job)) throw new Error(`invalid --job: ${job}`);
  const result = await readResult(a.result, job);
  const dead = result.exitCode === EXIT_CODES.tokenDead;
  const label = dead ? "token-dead" : (a.label ?? "pipeline-failure");
  const known = LABELS[label as keyof typeof LABELS];
  const title = known?.title ?? "Daily pipeline failing";
  const body = buildIssueBody({ ...result, kind: label, job, runUrl: runUrlFromEnv(env) });
  try {
    const r = await upsertIssue(deps.gh, { label, title, body });
    console.log(`ops-alert: issue ${r.action} #${r.number} (${label})`);
  } catch (e) {
    console.error(`ops-alert: issue upsert failed: ${errText(e)}`);
  }
  await pingHc("fail", {
    url: env.HC_PING_URL,
    fetchFn: deps.fetchFn,
    sleepMs: deps.sleepMs,
    body: `${job} ${result.exitName} ${result.date}`,
  });
  const reason = result.reason ? `: ${redactSecrets(result.reason)}` : "";
  await sendTelegramMessage(
    `Daily pipeline: ${job} failed for ${result.date}\n${result.exitName}${reason}\n${title}`,
    { text: "View run", url: runUrlFromEnv(env) },
    { env, fetchFn: deps.fetchFn, sleepMs: deps.sleepMs },
  );
}

export async function resolve(a: Record<string, string>, deps: AlertDeps): Promise<void> {
  const labels = (a.labels ?? "pipeline-failure,token-dead").split(",").map((s) => s.trim()).filter(Boolean);
  const comment = `Resolved by successful run ${runUrlFromEnv(deps.env ?? process.env)}`;
  for (const l of labels) {
    try {
      const closed = await closeIssues(deps.gh, l, comment);
      if (closed.length) console.log(`ops-alert: closed ${closed.length} ${l} issue(s)`);
    } catch (e) {
      console.error(`ops-alert: close ${l} failed: ${errText(e)}`);
    }
  }
}

export async function lowBacklog(a: Record<string, string>, deps: AlertDeps): Promise<void> {
  if (!/^\d+$/.test(a.count ?? "")) throw new Error("--count must be a non-negative integer");
  const count = Number(a.count);
  const threshold = a.threshold === undefined ? 14 : Number(a.threshold);
  if (!Number.isInteger(threshold) || threshold < 0) throw new Error("--threshold must be a non-negative integer");
  if (count < threshold) {
    const body = `Usable queued topics: ${count} (threshold ${threshold}).\nRun: ${runUrlFromEnv(deps.env ?? process.env)}\nAdd topics to topics.json on the state branch.`;
    const r = await openOnce(deps.gh, { label: "low-backlog", title: LABELS["low-backlog"].title, body });
    console.log(`ops-alert: low-backlog ${r.action} #${r.number}`);
  } else {
    await closeIssues(deps.gh, "low-backlog", `Backlog back at ${count} usable topics.`);
  }
}

export async function dispatch(args: string[], deps: AlertDeps): Promise<void> {
  const sub = args[0];
  try {
    const a = parseArgs(args.slice(1));
    if (sub === "failure") await failure(a, deps);
    else if (sub === "resolve") await resolve(a, deps);
    else if (sub === "ping-success") {
      await pingHc("success", { url: (deps.env ?? process.env).HC_PING_URL, fetchFn: deps.fetchFn, sleepMs: deps.sleepMs });
    } else if (sub === "low-backlog") await lowBacklog(a, deps);
    else console.error(`ops-alert: unknown subcommand\n${USAGE}`);
  } catch (e) {
    console.error(`ops-alert ${sub ?? ""}: ${errText(e)}`);
  }
}

/** Alerting must never mask the original failure: the exit code is always 0. */
export async function run(args: string[]): Promise<void> {
  await dispatch(args, { gh: defaultGh });
}
