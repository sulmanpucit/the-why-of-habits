import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { OpsResultSchema } from "@pe/core";
import type { LedgerEntry, RunManifest } from "@pe/core";
import { readLedger, readManifest, writeManifest } from "@pe/state";
import { parseArgs } from "../args";
import { redactSecrets } from "../dryrun/stages/audio";
import { IN_FLIGHT } from "../ops/decide";
import { appendSummary } from "../ops/ghOutput";
import { defaultGh } from "../ops/issues";
import type { GhRunner } from "../ops/issues";
import { makePersist } from "../ops/persist";
import type { Persist } from "../ops/persist";
import { ghRunApproval, ghRunStatus } from "./ops-preflight";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ID_RE = /^\d+$/;
const USAGE = "Usage: pipeline ops-sweep --state-dir <dir> [--state-push] [--max-age-hours 72] [--date YYYY-MM-DD] [--result <file>]";
/** Manifests older than this many days are never revisited. */
const LOOKBACK_DAYS = 10;

type Approval = "approved" | "rejected" | null;
export type StaleClass = "leave" | "expired" | "approval-rejected";

/** Ids of runs created more than maxAgeHours before now. */
export function selectExpired(runs: Array<{ databaseId: number; createdAt: string }>, now: Date, maxAgeHours = 72): number[] {
  const cutoff = now.getTime() - maxAgeHours * 3_600_000;
  return runs.filter((r) => Date.parse(r.createdAt) < cutoff).map((r) => r.databaseId);
}

/**
 * D-10 / Pitfall 1: decide whether a past rendered manifest is still legitimately waiting.
 * expired and approval-rejected return the topic to the queue; neither is a failure.
 */
export function classifyStaleRendered(input: {
  manifest: RunManifest;
  ledger: LedgerEntry | null;
  runStatus: string | null;
  approval: Approval;
  today: string;
}): StaleClass {
  const { manifest, ledger, runStatus, approval, today } = input;
  if (manifest.status !== "rendered" || manifest.mode !== "live" || manifest.date >= today) return "leave";
  if (runStatus && IN_FLIGHT.has(runStatus)) return "leave";
  if (approval === "rejected") return "approval-rejected";
  if (ledger && ledger.state !== "failed") return "leave";
  if (runStatus === null || runStatus === "completed") return "expired";
  return "leave";
}

export interface SweepDeps {
  gh: GhRunner;
  runStatus: (runId: string) => Promise<string | null>;
  runApproval: (runId: string) => Promise<Approval>;
  persist?: Persist;
  now?: () => Date;
}

export interface SweepOpts {
  stateDir: string;
  statePush?: boolean;
  maxAgeHours?: number;
  date: string;
  resultPath: string;
  repo: string;
}

export interface SweepResult {
  exitCode: number;
  changed: Record<string, "expired" | "approval-rejected">;
  cancelled: number[];
}

function lookbackDates(today: string): string[] {
  const base = Date.parse(`${today}T00:00:00Z`);
  const out: string[] = [];
  for (let i = 0; i <= LOOKBACK_DAYS; i++) out.push(new Date(base - i * 86_400_000).toISOString().slice(0, 10));
  return out;
}

export async function sweep(opts: SweepOpts, deps: SweepDeps): Promise<SweepResult> {
  if (!DATE_RE.test(opts.date) || Number.isNaN(Date.parse(opts.date))) throw new Error(`invalid date: ${opts.date}`);
  if (!REPO_RE.test(opts.repo)) throw new Error("invalid repository");
  const now = (deps.now ?? (() => new Date()))();
  const changed: Record<string, "expired" | "approval-rejected"> = {};
  const cancelled: number[] = [];
  const lines: string[] = [];

  // Step 1 (D-10): cancel approvals waiting longer than the max age.
  try {
    const listed = await deps.gh([
      "run", "list", "--workflow", "daily.yml", "--status", "waiting",
      "--json", "databaseId,createdAt", "--limit", "50", "--repo", opts.repo,
    ]);
    if (listed.code !== 0) throw new Error(`gh run list failed (exit ${listed.code})`);
    const runs = (JSON.parse(listed.stdout || "[]") as Array<{ databaseId: number; createdAt: string }>).filter(
      (r) => Number.isInteger(r.databaseId) && ID_RE.test(String(r.databaseId)) && typeof r.createdAt === "string",
    );
    for (const id of selectExpired(runs, now, opts.maxAgeHours ?? 72)) {
      try {
        const res = await deps.gh(["run", "cancel", String(id), "--repo", opts.repo]);
        if (res.code === 0) cancelled.push(id);
        else console.error(`sweep: cancel of run ${id} failed (exit ${res.code})`);
      } catch (e) {
        console.error(`sweep: cancel of run ${id} failed: ${redactSecrets(e instanceof Error ? e.message : String(e))}`);
      }
    }
  } catch (e) {
    console.error(`sweep: listing waiting runs failed: ${redactSecrets(e instanceof Error ? e.message : String(e))}`);
  }

  // Step 2 (D-10 + Pitfall 1): classify past rendered manifests.
  const cancelledIds = new Set(cancelled.map(String));
  for (const date of lookbackDates(opts.date)) {
    try {
      const manifest = await readManifest(opts.stateDir, date);
      if (!manifest || manifest.status !== "rendered") continue;
      const ids = [manifest.publishRunId, manifest.renderRunId].filter((x): x is string => !!x);
      if (ids.some((id) => cancelledIds.has(id))) {
        changed[date] = "expired";
        continue;
      }
      const active = manifest.publishRunId ?? manifest.renderRunId;
      if (!active || !ID_RE.test(active)) continue;
      const runStatus = await deps.runStatus(active).catch(() => null);
      const approval = runStatus === "completed" ? await deps.runApproval(active).catch(() => null) : null;
      const ledger = await readLedger(opts.stateDir, date).catch(() => null);
      const cls = classifyStaleRendered({ manifest, ledger, runStatus, approval, today: opts.date });
      if (cls !== "leave") changed[date] = cls;
    } catch (e) {
      console.error(`sweep: ${date} skipped: ${redactSecrets(e instanceof Error ? e.message : String(e))}`);
    }
  }

  // Step 3: single persist. Topics, history and ledger stay untouched: the topic is back in the queue, not failed.
  const dates = Object.keys(changed);
  if (dates.length > 0) {
    const persist = deps.persist ?? makePersist(opts.stateDir, opts.statePush === true);
    await persist("state: sweep pending publishes", async (dir) => {
      for (const date of dates) {
        const m = await readManifest(dir, date);
        if (!m || m.status !== "rendered") continue;
        await writeManifest(dir, { ...m, status: changed[date], updatedAt: now.toISOString() });
      }
    });
    for (const date of dates) lines.push(`${date}: rendered -> ${changed[date]}`);
  }
  for (const id of cancelled) lines.push(`cancelled waiting run ${id}`);

  const reason = lines.length > 0 ? lines.join("; ") : "nothing to sweep";
  const r = OpsResultSchema.parse({ job: "sweep", date: opts.date, exitCode: 0, exitName: "ok", reason });
  await mkdir(path.dirname(path.resolve(opts.resultPath)), { recursive: true });
  await writeFile(opts.resultPath, JSON.stringify(r, null, 2) + "\n");
  appendSummary(`### Sweep\n\n${lines.length > 0 ? lines.map((l) => `- ${l}`).join("\n") : "Nothing to sweep."}`);
  console.log(`sweep: ${reason}`);
  return { exitCode: 0, changed, cancelled };
}

export async function run(args: string[]): Promise<void> {
  let a: Record<string, string>;
  try {
    a = parseArgs(args, { booleans: ["state-push"] });
  } catch (e) {
    console.error(`ops-sweep: ${e instanceof Error ? e.message : String(e)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const date = a.date ?? new Date().toISOString().slice(0, 10);
  const maxAge = a["max-age-hours"] === undefined ? 72 : Number(a["max-age-hours"]);
  const repo = process.env.GITHUB_REPOSITORY ?? "";
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date)) || !a["state-dir"] || !(maxAge > 0) || !REPO_RE.test(repo)) {
    console.error(`ops-sweep: invalid or missing --date/--state-dir/--max-age-hours or GITHUB_REPOSITORY\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  try {
    const res = await sweep(
      {
        stateDir: a["state-dir"],
        statePush: a["state-push"] === "true",
        maxAgeHours: maxAge,
        date,
        repo,
        resultPath: a.result ?? path.join("out", "ops", "sweep.json"),
      },
      { gh: defaultGh, runStatus: ghRunStatus, runApproval: ghRunApproval },
    );
    process.exitCode = res.exitCode;
  } catch (e) {
    // Sweeping must not alert-storm: log and succeed.
    console.error(`ops-sweep: ${redactSecrets(e instanceof Error ? e.message : String(e))}`);
    process.exitCode = 0;
  }
}
