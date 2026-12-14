import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type GitRunner = (args: string[], cwd: string) => Promise<{ stdout: string; code: number }>;

export class StatePushError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StatePushError";
  }
}

const D = "\\d{4}-\\d{2}-\\d{2}";
/** Exactly the paths the public `state` branch may ever contain (T-03-03-01): no media, no arbitrary files. */
export const STATE_PATH_ALLOWLIST: RegExp[] = [
  /^topics\.json$/,
  /^history\.json$/,
  /^ops\.json$/,
  /^\.gitignore$/,
  /^README\.md$/,
  /^runs\/\.gitkeep$/,
  /^ledger\/\.gitkeep$/,
  new RegExp(`^runs/${D}/manifest\\.json$`),
  new RegExp(`^ledger/${D}\\.json$`),
];

const SECRET_ENV = ["YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN", "HC_PING_URL", "ANTHROPIC_API_KEY", "FAL_KEY"];

export const defaultGit: GitRunner = (args, cwd) =>
  new Promise((resolve) => {
    // execFile with an args array: no shell (T-03-03-03).
    execFile(process.env.GIT_BIN ?? "git", args, { cwd, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
      const c = err ? (err as { code?: unknown }).code : 0;
      resolve({ stdout: String(stdout ?? ""), code: typeof c === "number" ? c : err ? 1 : 0 });
    });
  });

export interface WithStateOpts {
  git?: GitRunner;
  maxAttempts?: number;
  sleep?: (ms: number) => Promise<void>;
  branch?: string;
  remote?: string;
  secretValues?: string[];
}

const BOT = [
  "-c",
  "user.name=github-actions[bot]",
  "-c",
  "user.email=41898282+github-actions[bot]@users.noreply.github.com",
];

/**
 * Compare-and-swap writer for the state branch. Each attempt re-syncs to the remote tip, re-applies the
 * mutation, validates the staged diff, commits and pushes. A rejected push loops; never force-pushes.
 */
export async function withState(
  stateDir: string,
  message: string,
  mutate: (dir: string) => Promise<void>,
  opts: WithStateOpts = {},
): Promise<{ committed: boolean; attempts: number }> {
  const git = opts.git ?? defaultGit;
  const maxAttempts = opts.maxAttempts ?? 5;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const branch = opts.branch ?? "state";
  const remote = opts.remote ?? "origin";
  const dir = path.resolve(stateDir);
  const secrets = (
    opts.secretValues ?? SECRET_ENV.map((k) => process.env[k]).filter((v): v is string => typeof v === "string")
  ).filter((v) => v.length >= 8);

  const must = async (args: string[]): Promise<string> => {
    const r = await git(args, dir);
    if (r.code !== 0) throw new StatePushError(`git ${args[0]} failed (exit ${r.code})`);
    return r.stdout;
  };

  // Safety: reset --hard / clean only ever run in a dedicated checkout, never an enclosing repo.
  const gd = (await must(["rev-parse", "--git-dir"])).trim();
  if (gd !== ".git") throw new StatePushError("state dir is not the root of its own git checkout");

  const restore = async (): Promise<void> => {
    await must(["reset", "-q", "--hard", `${remote}/${branch}`]);
    await must(["clean", "-fdq"]);
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await must(["fetch", "-q", remote, branch]);
    await restore();
    await mutate(dir);
    await must(["add", "-A"]);
    const staged = (await must(["diff", "--cached", "--name-only", "-z"])).split("\0").filter(Boolean);
    if (staged.length === 0) return { committed: false, attempts: attempt };

    const bad = staged.find((p) => !STATE_PATH_ALLOWLIST.some((r) => r.test(p)));
    if (bad !== undefined) {
      await restore();
      throw new StatePushError(`path not allowlisted: ${bad}`);
    }
    for (const p of staged) {
      let text: string;
      try {
        text = await readFile(path.join(dir, p), "utf8");
      } catch {
        continue; // deleted file
      }
      if (secrets.some((s) => text.includes(s))) {
        await restore();
        throw new StatePushError("staged content contains a secret value");
      }
    }

    await must([...BOT, "commit", "-q", "-m", message]);
    const push = await git(["push", "-q", remote, `HEAD:${branch}`], dir);
    if (push.code === 0) return { committed: true, attempts: attempt };
    if (attempt >= maxAttempts) break;
    await sleep(attempt * 2000 + Math.floor(Math.random() * 3000));
  }
  throw new StatePushError(`state push failed after ${maxAttempts} attempts`);
}
