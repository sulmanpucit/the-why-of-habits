import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { OpsResultSchema } from "@pe/core";
import { createOAuth2, createYouTubeClient } from "@pe/publishers";
import { readLedger, readManifest, readOpsState, writeManifest, writeOpsState } from "@pe/state";
import { parseArgs } from "../args";
import { redactSecrets } from "../dryrun/stages/audio";
import { EXIT_CODES } from "../dryrun/types";
import { appendSummary, setOutput } from "../ops/ghOutput";
import { decideAction } from "../ops/decide";
import { LABELS, buildIssueBody, defaultGh, openOnce, runUrlFromEnv } from "../ops/issues";
import { makePersist } from "../ops/persist";
import type { Persist } from "../ops/persist";

const execFileP = promisify(execFile);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const USAGE = "Usage: pipeline ops-preflight --state-dir <dir> --date YYYY-MM-DD [--result <file>] [--state-push]";

export type TokenClass = "invalid_grant" | "invalid_client" | "unauthorized_client" | "error";

export function classifyTokenError(message: string): TokenClass {
  if (/invalid_grant/.test(message)) return "invalid_grant";
  if (/invalid_client/.test(message)) return "invalid_client";
  if (/unauthorized_client/.test(message)) return "unauthorized_client";
  return "error";
}

export type TokenCheck = { ok: true; channelTitle: string | null } | { ok: false; error: string };

export interface PreflightDeps {
  checkToken: () => Promise<TokenCheck>;
  runStatus: (runId: string) => Promise<string | null>;
  runApproval?: (runId: string) => Promise<"approved" | "rejected" | null>;
  now?: () => Date;
  openReminder?: (mintedAt: string, days: number) => Promise<void>;
  persist?: Persist;
}

export interface PreflightOpts {
  statePush?: boolean;
  stateDir: string;
  date: string;
  resultPath: string;
  /** Overrides env PUBLISH_MODE (tests). */
  mode?: string;
  /** Overrides env GITHUB_RUN_ID (tests). */
  runId?: string;
}

export interface PreflightResult {
  exitCode: number;
  action?: "skip" | "full" | "publish-only";
  reason: string;
}

async function writeResult(opts: PreflightOpts, exitCode: number, exitName: string, reason: string): Promise<void> {
  const r = OpsResultSchema.parse({ job: "preflight", date: opts.date, exitCode, exitName, reason });
  await mkdir(path.dirname(path.resolve(opts.resultPath)), { recursive: true });
  await writeFile(opts.resultPath, JSON.stringify(r, null, 2) + "\n");
}

const REMINDER_DAYS = 150;

/** D-15/OPS-05: open the token-age reminder once. Never changes the preflight exit code. */
async function maybeRemind(opts: PreflightOpts, deps: PreflightDeps): Promise<void> {
  try {
    const s = await readOpsState(opts.stateDir);
    if (!s || s.reminderOpenedAt) return;
    const now = (deps.now ?? (() => new Date()))();
    const days = Math.floor((now.getTime() - Date.parse(s.tokenMintedAt)) / 86_400_000);
    if (!(days >= REMINDER_DAYS)) return;
    await (deps.openReminder ?? defaultOpenReminder)(s.tokenMintedAt, days);
    const persist = deps.persist ?? makePersist(opts.stateDir, opts.statePush === true);
    await persist("state: token reminder opened", (dir) => writeOpsState(dir, { ...s, reminderOpenedAt: now.toISOString() }));
    console.log(`preflight: token reminder opened (${days} days old)`);
  } catch (e) {
    console.error(`preflight: token reminder failed: ${redactSecrets(errText(e))}`);
  }
}

async function defaultOpenReminder(mintedAt: string, days: number): Promise<void> {
  const body = buildIssueBody({
    kind: "token-reminder",
    job: "preflight",
    date: new Date().toISOString().slice(0, 10),
    exitCode: 0,
    exitName: "ok",
    reason: `token minted ${mintedAt}, ${days} days old`,
    runUrl: runUrlFromEnv(),
  });
  await openOnce(defaultGh, { label: "token-reminder", title: LABELS["token-reminder"].title, body });
}

export async function preflight(opts: PreflightOpts, deps: PreflightDeps): Promise<PreflightResult> {
  if (!DATE_RE.test(opts.date) || Number.isNaN(Date.parse(opts.date))) throw new Error(`invalid date: ${opts.date}`);
  // D-15: token health first, before any spend. The raw error text is never persisted or printed.
  const tok = await deps.checkToken();
  if (!tok.ok) {
    const cls = classifyTokenError(tok.error);
    await writeResult(opts, EXIT_CODES.tokenDead, "tokenDead", cls);
    setOutput("action", "skip");
    setOutput("date", opts.date);
    setOutput("reason", cls);
    appendSummary(`### Preflight\n\nYouTube token dead: ${cls}`);
    console.error(`preflight: YouTube token check failed (${cls})`);
    return { exitCode: EXIT_CODES.tokenDead, reason: cls };
  }
  await maybeRemind(opts, deps);
  const manifest = await readManifest(opts.stateDir, opts.date);
  const mode = (opts.mode ?? process.env.PUBLISH_MODE) === "live" ? "live" : "dry";
  const ledger = await readLedger(opts.stateDir, opts.date).catch(() => null);
  // The manifest's ACTIVE run: the publish-only run that is waiting, else the render run.
  const activeRunId = manifest?.publishRunId ?? manifest?.renderRunId;
  let renderRunStatus: string | null = null;
  let approval: "approved" | "rejected" | null = null;
  if (manifest && activeRunId && (manifest.status === "rendering" || manifest.status === "rendered")) {
    renderRunStatus = await deps.runStatus(activeRunId).catch(() => null);
    if (manifest.status === "rendered" && renderRunStatus === "completed" && deps.runApproval) {
      approval = await deps.runApproval(activeRunId).catch(() => null);
    }
  }
  const d = decideAction({ manifest, ledger, renderRunStatus, approval, mode });
  const persist = deps.persist ?? makePersist(opts.stateDir, opts.statePush === true);
  if (manifest && d.markStatus) {
    // D-10: owner rejection is a decision, not a failure; topic returns to the queue, exit stays 0.
    await persist(`state: approval rejected ${opts.date}`, (dir) =>
      writeManifest(dir, { ...manifest, status: d.markStatus!, updatedAt: (deps.now ?? (() => new Date()))().toISOString() }),
    );
  }
  if (manifest && d.action === "publish-only") {
    const rid = opts.runId ?? process.env.GITHUB_RUN_ID ?? "";
    if (/^\d+$/.test(rid)) {
      await persist(`state: publish run ${opts.date}`, (dir) =>
        writeManifest(dir, { ...manifest, publishRunId: rid, updatedAt: (deps.now ?? (() => new Date()))().toISOString() }),
      );
    }
  }
  setOutput("action", d.action);
  setOutput("date", opts.date);
  setOutput("reason", d.reason);
  setOutput("render_run_id", manifest?.renderRunId ?? "");
  appendSummary(`### Preflight\n\n${opts.date}: action=${d.action} (${d.reason})`);
  await writeResult(opts, 0, "ok", d.reason);
  console.log(`preflight: ${opts.date} action=${d.action} reason=${d.reason}`);
  return { exitCode: 0, action: d.action, reason: d.reason };
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export async function ghRunStatus(runId: string): Promise<string | null> {
  if (!/^\d+$/.test(runId)) return null;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) return null;
  try {
    const { stdout } = await execFileP("gh", ["run", "view", runId, "--repo", repo, "--json", "status", "--jq", ".status"], {
      env: process.env,
    });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/** Review history of a workflow run: any "rejected" wins, else "approved", else null. Never throws. */
export async function ghRunApproval(runId: string): Promise<"approved" | "rejected" | null> {
  if (!/^\d+$/.test(runId)) return null;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return null;
  try {
    const { stdout } = await execFileP(
      "gh",
      ["api", `repos/${repo}/actions/runs/${runId}/approvals`, "--jq", "[.[].state]"],
      { env: process.env },
    );
    const states = JSON.parse(stdout.trim() || "[]") as unknown;
    if (!Array.isArray(states)) return null;
    if (states.includes("rejected")) return "rejected";
    if (states.includes("approved")) return "approved";
    return null;
  } catch {
    return null;
  }
}

export async function run(args: string[]): Promise<void> {
  let a: Record<string, string>;
  try {
    a = parseArgs(args, { booleans: ["state-push"] });
  } catch (e) {
    console.error(`ops-preflight: ${errText(e)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const date = a.date ?? new Date().toISOString().slice(0, 10);
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date)) || !a["state-dir"]) {
    console.error(`ops-preflight: invalid or missing --date/--state-dir\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  let creds: { clientId: string; clientSecret: string; refreshToken: string };
  try {
    creds = { clientId: need("YT_CLIENT_ID"), clientSecret: need("YT_CLIENT_SECRET"), refreshToken: need("YT_REFRESH_TOKEN") };
  } catch (e) {
    console.error(`ops-preflight: ${errText(e)}`);
    process.exitCode = EXIT_CODES.config;
    return;
  }
  const checkToken = async (): Promise<TokenCheck> => {
    try {
      await createOAuth2(creds).getAccessToken();
      const res = await createYouTubeClient(creds).channels.list({ part: ["snippet"], mine: true });
      return { ok: true, channelTitle: res.data.items?.[0]?.snippet?.title ?? null };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  };
  const res = await preflight(
    { stateDir: a["state-dir"], statePush: a["state-push"] === "true", date, resultPath: a.result ?? path.join("out", "ops", "preflight.json") },
    { checkToken, runStatus: ghRunStatus, runApproval: ghRunApproval },
  );
  process.exitCode = res.exitCode;
}
