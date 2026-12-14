import { existsSync, readdirSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { OpsStateSchema, TopicsFileSchema } from "@pe/core";
import { MAX_FAILED_ATTEMPTS } from "@pe/state";
import { parseArgs } from "../args";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** D-08: topics with weak sourcing that must never be auto-picked. */
export const PARKED_SLUGS = ["talk-to-pets-like-people", "pushing-your-chair-in", "never-post-photos"] as const;
const TOKEN_MINTED_AT = "2026-12-02T12:28:00.000Z";

const USAGE = "Usage: state-init --out <dir> [--date YYYY-MM-DD]";

const STATE_GITIGNORE = ["*.mp4", "*.m4a", "*.mp3", "*.wav", "*.png", "*.tmp-*", ""].join("\n");

const STATE_README = `# State branch

This branch is public run state. It is written only by GitHub Actions (daily, verify and sweep jobs).

- It holds no media (no MP4, audio or images) and no secrets.
- \`data/\` on \`main\` is the test and local seed; this branch is the source of truth for live runs.
- Layout: \`topics.json\`, \`history.json\`, \`ops.json\`, \`runs/<date>/manifest.json\`, \`ledger/<date>.json\`.
`;

export async function buildStateSeed(dataDir: string, outDir: string, opts: { date: string }): Promise<void> {
  if (!DATE_RE.test(opts.date) || Number.isNaN(Date.parse(opts.date))) throw new Error(`invalid date: ${opts.date}`);
  const raw = JSON.parse(await readFile(path.join(dataDir, "topics.json"), "utf8")) as { topics: { slug: string }[] };
  for (const slug of PARKED_SLUGS) {
    if (!raw.topics.some((t) => t.slug === slug)) throw new Error(`cannot park missing topic: ${slug}`);
  }
  const parked = new Set<string>(PARKED_SLUGS);
  const topics = raw.topics.map((t) =>
    parked.has(t.slug)
      ? {
          ...t,
          failedAttempts: MAX_FAILED_ATTEMPTS,
          lastFailure: { date: opts.date, reason: "parked: weak sourcing (D-08)" },
        }
      : t,
  );
  const topicsFile = TopicsFileSchema.parse({ ...raw, topics });
  const ops = OpsStateSchema.parse({ version: 1, tokenMintedAt: TOKEN_MINTED_AT });

  await mkdir(path.join(outDir, "runs"), { recursive: true });
  await mkdir(path.join(outDir, "ledger"), { recursive: true });
  await writeFile(path.join(outDir, "topics.json"), JSON.stringify(topicsFile, null, 2) + "\n");
  await copyFile(path.join(dataDir, "history.json"), path.join(outDir, "history.json"));
  await writeFile(path.join(outDir, "ops.json"), JSON.stringify(ops, null, 2) + "\n");
  await writeFile(path.join(outDir, "runs", ".gitkeep"), "");
  await writeFile(path.join(outDir, "ledger", ".gitkeep"), "");
  await writeFile(path.join(outDir, ".gitignore"), STATE_GITIGNORE);
  await writeFile(path.join(outDir, "README.md"), STATE_README);
}

export async function run(args: string[]): Promise<void> {
  let a: Record<string, string>;
  try {
    a = parseArgs(args);
  } catch (err) {
    console.error(`state-init: ${err instanceof Error ? err.message : String(err)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  if (!a.out) {
    console.error(`state-init: --out is required\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const date = a.date ?? new Date().toISOString().slice(0, 10);
  if (existsSync(a.out) && readdirSync(a.out).length > 0) {
    console.error(`state-init: refusing non-empty out dir: ${a.out}`);
    process.exitCode = 2;
    return;
  }
  try {
    await buildStateSeed(path.resolve("data"), path.resolve(a.out), { date });
  } catch (err) {
    console.error(`state-init: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 2;
    return;
  }
  console.log(`state-init: seed written to ${a.out}`);
}
