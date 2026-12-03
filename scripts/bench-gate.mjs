#!/usr/bin/env node
// D-05 runner gate for the neon worst case (plan 02-16). No dependencies.
// Usage: node scripts/bench-gate.mjs <downloadDir> <runId> <quality> [final]
//   downloadDir: output of `gh run download <runId> -D <dir>` (one subdir per artifact)
// Prints a markdown table of every benchmark-*.json found and exactly one verdict line:
//   D-05 gate: PASS (quality=<quality>, run <runId>)          exit 0
//   D-05 gate: FAIL (quality=<quality>, run <runId>; <why>)   exit 1
// With "final" the prefix is "D-05 final:". The verdict is never typed by hand: paste this stdout.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const WALL_MAX_S = 1200;
const MEM_MAX_PCT = 75;

const [dir, runId, quality, final] = process.argv.slice(2);
if (!dir || !runId || !quality) {
  console.error("Usage: node scripts/bench-gate.mjs <downloadDir> <runId> <quality> [final]");
  process.exit(2);
}
const prefix = final === "final" ? "D-05 final:" : "D-05 gate:";

function walk(d) {
  if (!existsSync(d)) return [];
  return readdirSync(d).flatMap((n) => {
    const p = path.join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return null;
  }
};

const files = walk(dir);
const benches = files
  .filter((f) => /benchmark-.+\.json$/.test(path.basename(f)))
  .map(readJson)
  .filter(Boolean)
  .sort((a, b) => String(a.cut).localeCompare(String(b.cut)) || a.concurrency - b.concurrency);

console.log("| Cut | Conc | Wall s | fps | Peak sys mem MB | Peak mem % | Frames | Duration s |");
console.log("|-----|------|--------|-----|-----------------|------------|--------|------------|");
for (const b of benches) {
  console.log(
    `| ${b.cut} | ${b.concurrency} | ${b.wallS} | ${b.renderFps ?? "n/a"} | ${b.peakSystemUsedMb} of ${b.totalMemMb} | ${b.memPct} | ${b.frames} | ${Number(b.durationS).toFixed(1)} |`,
  );
}

const dets = files.filter((f) => /^determinism-.+\.json$/.test(path.basename(f)));
for (const f of dets) {
  const d = readJson(f);
  console.log("");
  console.log(
    `Determinism ${path.basename(f, ".json").replace(/^determinism-/, "")}: ` +
      (d ? `framemd5Equal=${d.framemd5Equal} audioMd5Equal=${d.audioMd5Equal} fileHashEqual=${d.fileHashEqual} (concurrency ${d.concurrency})` : "unreadable"),
  );
}
console.log("");

const why = [];
const neon75 = readJson(path.join(dir, "bench-neon75-c2", "benchmark-neon75-c2.json")) ?? benches.find((b) => b.cut === "neon75" && b.concurrency === 2);
if (!neon75) {
  why.push("missing benchmark-neon75-c2.json");
} else {
  if (!(Number(neon75.wallS) > 0)) why.push(`neon75 c2 wall ${neon75.wallS} s is not a positive number`);
  else if (neon75.wallS > WALL_MAX_S) why.push(`neon75 c2 wall ${neon75.wallS} s > ${WALL_MAX_S} s`);
  if (!(Number(neon75.memPct) > 0)) why.push(`neon75 c2 peak mem ${neon75.memPct}% is not a positive number`);
  else if (neon75.memPct > MEM_MAX_PCT) why.push(`neon75 c2 peak mem ${neon75.memPct}% > ${MEM_MAX_PCT}%`);
}
const det = readJson(path.join(dir, "determinism-neon45", "determinism-neon45.json"));
if (!det) why.push("missing determinism-neon45.json");
else if (det.framemd5Equal !== true) why.push(`neon45 framemd5Equal=${det.framemd5Equal}`);

const head = `quality=${quality}, run ${runId}`;
if (neon75 || det) {
  console.log(
    `Gate inputs: neon75 c2 wall ${neon75?.wallS ?? "n/a"} s (max ${WALL_MAX_S}), peak mem ${neon75?.memPct ?? "n/a"}% (max ${MEM_MAX_PCT}%), neon45 framemd5Equal=${det?.framemd5Equal ?? "n/a"}`,
  );
  console.log("");
}
if (why.length === 0) {
  console.log(`${prefix} PASS (${head})`);
  process.exit(0);
}
console.log(`${prefix} FAIL (${head}; ${why.join("; ")})`);
process.exit(1);
