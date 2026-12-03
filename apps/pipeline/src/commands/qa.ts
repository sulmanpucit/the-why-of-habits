import { readFile, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VideoPropsSchema } from "@pe/core";
import { runQa } from "@pe/qa/runQa";
import { parseArgs } from "../args";
import { EXIT_CODES } from "../dryrun/types";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

const within = (child: string, parent: string): boolean => {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

/** T-02-10-2: the run dir must resolve inside the repo's out/ or the OS temp dir. */
export async function resolveRunDir(dir: string): Promise<string> {
  const real = await realpath(path.resolve(dir));
  const roots = await Promise.all(
    [path.join(repoRoot, "out"), os.tmpdir()].map((p) => realpath(p).catch(() => path.resolve(p))),
  );
  if (!roots.some((r) => within(real, r))) {
    throw new Error(`--run-dir must be inside ${path.join(repoRoot, "out")} or ${os.tmpdir()}`);
  }
  return real;
}

/** `pipeline qa --run-dir <dir>`: re-runs the QA gate on a dry-run directory. Exit 12 on failure. */
export async function run(args: string[]): Promise<void> {
  const a = parseArgs(args);
  if (!a["run-dir"]) {
    console.error("Usage: pipeline qa --run-dir <dir> (holds video.mp4, props.json, mix.m4a, run.json)");
    process.exit(2);
  }
  let dir: string;
  try {
    dir = await resolveRunDir(a["run-dir"]);
  } catch (e) {
    console.error(`qa: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(2);
  }
  const readJson = async (f: string) => JSON.parse(await readFile(path.join(dir, f), "utf8")) as unknown;
  const props = VideoPropsSchema.parse(await readJson("props.json"));
  const runJson = (await readJson("run.json")) as { voice?: string; provider?: string; fallbackFrom?: string };
  const report = await runQa({
    videoPath: path.join(dir, "video.mp4"),
    props,
    mixPath: path.join(dir, "mix.m4a"),
    run: { voice: runJson.voice, provider: runJson.provider, fallbackFrom: runJson.fallbackFrom },
  });

  const w = Math.max(...report.checks.map((c) => c.id.length));
  console.log(`QA ${dir}`);
  for (const c of report.checks) console.log(`  ${c.passed ? "PASS" : "FAIL"}  ${c.id.padEnd(w)}  ${c.detail}`);
  console.log(report.passed ? "QA: PASS" : "QA: FAIL");
  if (!report.passed) process.exit(EXIT_CODES.qa);
}
