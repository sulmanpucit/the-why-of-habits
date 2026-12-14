import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { OpsResultSchema } from "@pe/core";
import { createOAuth2, createYouTubeClient } from "@pe/publishers";
import { readManifest, readOpsState, writeOpsState } from "@pe/state";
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
  now?: () => Date;
  openReminder?: (mintedAt: string, days: number) => Promise<void>;
  persist?: Persist;
}

export interface PreflightOpts {
  statePush?: boolean;
  stateDir: string;
  date: string;
  resultPath: string;
}

export interface PreflightResult {
  exitCode: number;
  action?: "skip" | "full";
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
  let renderRunStatus: string | null = null;
  if (manifest?.status === "rendering" && manifest.renderRunId) {
    renderRunStatus = await deps.runStatus(manifest.renderRunId).catch(() => null);
  }
  const d = decideAction({ manifest, renderRunStatus });
  setOutput("action", d.action);
  setOutput("date", opts.date);
  setOutput("reason", d.reason);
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

async function ghRunStatus(runId: string): Promise<string | null> {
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
    { checkToken, runStatus: ghRunStatus },
  );
  process.exitCode = res.exitCode;
}
