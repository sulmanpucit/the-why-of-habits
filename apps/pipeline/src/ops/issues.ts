import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { redactSecrets } from "../dryrun/stages/audio";

export type GhRunner = (args: string[]) => Promise<{ stdout: string; code: number }>;

/** Default runner: execFile (no shell), args array only. Never rejects; failures surface as code != 0. */
export const defaultGh: GhRunner = (args) =>
  new Promise((resolve) => {
    execFile("gh", args, { env: process.env, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      const raw = err ? (err as { code?: unknown }).code : 0;
      resolve({ stdout: String(stdout ?? ""), code: err ? (typeof raw === "number" ? raw : 1) : 0 });
    });
  });

export const LABELS = {
  "pipeline-failure": { color: "d73a4a", description: "Daily pipeline failure", title: "Daily pipeline failing" },
  "token-dead": { color: "b60205", description: "YouTube refresh token is dead", title: "YouTube token dead: re-mint needed" },
  "token-reminder": { color: "fbca04", description: "YouTube token is aging", title: "YouTube token is 150+ days old: plan a re-mint" },
  "low-backlog": { color: "fbca04", description: "Topic backlog is low", title: "Topic backlog low" },
  "verify-failed": { color: "d93f0b", description: "Scheduled Short is not public", title: "Scheduled Short is not public" },
} as const;
export type LabelName = keyof typeof LABELS;

export interface IssueSpec {
  label: string;
  title: string;
  body: string;
}

function must(r: { stdout: string; code: number }, what: string): string {
  if (r.code !== 0) throw new Error(`gh ${what} failed (exit ${r.code})`);
  return r.stdout;
}

export async function ensureLabel(gh: GhRunner, name: string, color: string, description: string): Promise<void> {
  // --force updates when it already exists; a failure here must not block the issue itself.
  await gh(["label", "create", name, "--force", "--color", color, "--description", description]);
}

async function openNumbers(gh: GhRunner, label: string): Promise<number[]> {
  const out = must(
    await gh(["issue", "list", "--label", label, "--state", "open", "--json", "number", "--limit", "20"]),
    "issue list",
  );
  const arr = JSON.parse(out || "[]") as Array<{ number: number }>;
  return arr.map((x) => x.number).filter((n) => Number.isInteger(n));
}

async function withBodyFile<T>(body: string, fn: (file: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "gh-body-"));
  const file = path.join(dir, "body.md");
  try {
    await writeFile(file, redactSecrets(body), { mode: 0o600 });
    return await fn(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function createIssue(gh: GhRunner, spec: IssueSpec): Promise<number> {
  const known = LABELS[spec.label as LabelName];
  await ensureLabel(gh, spec.label, known?.color ?? "ededed", known?.description ?? spec.label);
  const out = await withBodyFile(spec.body, async (file) =>
    must(await gh(["issue", "create", "--label", spec.label, "--title", spec.title, "--body-file", file]), "issue create"),
  );
  const m = /\/issues\/(\d+)/.exec(out);
  return m ? Number(m[1]) : 0;
}

/** Comment on the open issue for the label, else create one. Never duplicates (D-14). */
export async function upsertIssue(gh: GhRunner, spec: IssueSpec): Promise<{ action: "created" | "commented"; number: number }> {
  const open = await openNumbers(gh, spec.label);
  if (open.length > 0) {
    const n = open[0];
    await withBodyFile(spec.body, async (file) => must(await gh(["issue", "comment", String(n), "--body-file", file]), "issue comment"));
    return { action: "commented", number: n };
  }
  return { action: "created", number: await createIssue(gh, spec) };
}

/** Open an issue only when none is open for the label; no comment otherwise. */
export async function openOnce(gh: GhRunner, spec: IssueSpec): Promise<{ action: "created" | "exists"; number: number }> {
  const open = await openNumbers(gh, spec.label);
  if (open.length > 0) return { action: "exists", number: open[0] };
  return { action: "created", number: await createIssue(gh, spec) };
}

/** Close every open issue with the label, adding the comment. Returns closed numbers. */
export async function closeIssues(gh: GhRunner, label: string, comment: string): Promise<number[]> {
  const open = await openNumbers(gh, label);
  const closed: number[] = [];
  for (const n of open) {
    await withBodyFile(comment, async (file) => must(await gh(["issue", "comment", String(n), "--body-file", file]), "issue comment"));
    must(await gh(["issue", "close", String(n)]), "issue close");
    closed.push(n);
  }
  return closed;
}

export interface IssueBodyInput {
  kind: string;
  job: string;
  date: string;
  exitCode: number;
  exitName: string;
  slug?: string;
  reason?: string;
  runUrl: string;
}

export function runUrlFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  const { GITHUB_SERVER_URL: s, GITHUB_REPOSITORY: r, GITHUB_RUN_ID: id } = env;
  return s && r && id ? `${s}/${r}/actions/runs/${id}` : "(run URL unavailable)";
}

export const REMINT_STEPS = [
  "1. Run `pnpm run pipeline yt-oauth-bootstrap` locally and complete the Google consent flow (see docs/PLATFORM-SETUP.md).",
  "2. Store the new token: `gh secret set YT_REFRESH_TOKEN` (secrets involved: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN).",
  "3. Update `tokenMintedAt` in ops.json on the `state` branch to today's date.",
  "4. Re-run the Daily short workflow; the next successful run closes this issue.",
].join("\n");

export function buildIssueBody(input: IssueBodyInput): string {
  const lines = [
    `Kind: ${input.kind}`,
    `Job: ${input.job}`,
    `Date: ${input.date}`,
    `Exit: ${input.exitName} (${input.exitCode})`,
    ...(input.slug ? [`Slug: ${input.slug}`] : []),
    ...(input.reason ? [`Reason: ${input.reason.replace(/\s+/g, " ").slice(0, 300)}`] : []),
    `Run: ${input.runUrl}`,
  ];
  if (input.kind === "token-dead" || input.kind === "token-reminder") lines.push("", "Re-mint steps:", REMINT_STEPS);
  return redactSecrets(lines.join("\n")).slice(0, 1500);
}
