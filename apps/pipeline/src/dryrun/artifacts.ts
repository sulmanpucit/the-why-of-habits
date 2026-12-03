import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { DryRunContext } from "./context";

const RUN_ID_RE = /^[a-z0-9-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `${date}-${slug}` (plus `-${seed}` for a custom seed), uniquified with -2, -3, ... (T-02-06-1). */
export function makeRunId(date: string, slug: string, seed: string | undefined, outRoot: string): string {
  if (!DATE_RE.test(date)) throw new Error(`invalid date: ${date}`);
  if (!RUN_ID_RE.test(slug)) throw new Error(`invalid slug: ${slug}`);
  let base = `${date}-${slug}`;
  if (seed !== undefined) {
    const s = seed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (!s) throw new Error(`invalid seed: ${seed}`);
    base = `${base}-${s}`;
  }
  if (!RUN_ID_RE.test(base)) throw new Error(`invalid runId: ${base}`);
  let id = base;
  for (let n = 2; existsSync(path.join(outRoot, id)); n++) id = `${base}-${n}`;
  return id;
}

/** Resolve `name` inside ctx.outDir; throws when it would land outside (T-02-06-1). */
export function artifactPath(ctx: DryRunContext, name: string): string {
  const root = path.resolve(ctx.outDir);
  const full = path.resolve(root, name);
  const rel = path.relative(root, full);
  if (!ctx.outDir || rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`artifact path outside outDir: ${name}`);
  }
  return full;
}

/** Writes JSON (objects) or text (strings) only inside ctx.outDir. */
export async function writeArtifact(ctx: DryRunContext, name: string, data: unknown): Promise<string> {
  const full = artifactPath(ctx, name);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n");
  return full;
}

function fmt(v: unknown): string {
  if (Array.isArray(v)) return v.map((x) => fmt(x)).join(", ");
  if (v !== null && typeof v === "object") {
    return Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => `${k}=${fmt(x)}`)
      .join(" ");
  }
  return String(v);
}

function visualsLine(ctx: DryRunContext): string[] {
  const beats = (ctx.props as { beats?: Array<{ visual?: { type?: string } }> } | undefined)?.beats;
  if (!ctx.props) return ["- (not rendered)"];
  if (!Array.isArray(beats) || beats.length === 0) return ["- flat (props has no beats)"];
  return [`- Beats: ${beats.length}`, `- Sequence: ${beats.map((b) => b.visual?.type ?? "?").join(" > ")}`];
}

export const FAIL_CLOSED_HEADING = "## Fact-check failed closed";

/**
 * FACT-05 alert line for a run that ended with the fact-check exit code (10), else null.
 * Phase 3 turns this line into a GitHub issue (OPS-04).
 */
export function failClosedLine(ctx: DryRunContext): string | null {
  if (ctx.exitCode !== 10) return null;
  const f = ctx.failure;
  const n = ctx.attempts;
  const issue = (f?.issue ?? ctx.error ?? "no detail").replace(/\s+/g, " ").trim();
  return `FACT-CHECK FAILED CLOSED: ${f?.reason ?? "reject"} after ${n} attempt(s) (${f?.gate ?? "unknown"}): ${issue}`;
}

/** summary.md, built from ctx fields only (no environment values, T-02-06-3). */
export async function writeSummary(ctx: DryRunContext): Promise<void> {
  const a = ctx.audio;
  const alert = failClosedLine(ctx);
  const lines: string[] = [];
  if (alert) {
    process.stderr.write(`${alert}\n`);
    lines.push(FAIL_CLOSED_HEADING, "", alert, "");
  }
  lines.push(`# Dry run ${ctx.runId}`, "");

  lines.push("## Topic", "");
  if (ctx.topic) {
    lines.push(`- ${ctx.topic.title} (\`${ctx.topic.slug}\`)`, `- Series: ${ctx.topic.series}`, `- Evidence: ${ctx.topic.evidence}`);
  } else lines.push("- (none selected)");

  lines.push("", "## Plan", "");
  if (ctx.plan) {
    for (const [k, v] of Object.entries(ctx.plan as Record<string, unknown>)) lines.push(`- ${k}: ${fmt(v)}`);
  } else lines.push("- (none)");

  lines.push("", "## Visuals", "", ...visualsLine(ctx));

  lines.push("", "## Script", "", `- Attempts: ${ctx.attempts}`);
  if (ctx.gateLog.length) {
    lines.push("", "| Attempt | Gate | Status | Issues |", "| --- | --- | --- | --- |");
    for (const g of ctx.gateLog) {
      lines.push(`| ${g.attempt} | ${g.gate} | ${g.status} | ${g.issues.join("; ").replace(/\|/g, "/") || "-"} |`);
    }
  }

  lines.push("", "## Voice", "");
  if (a) {
    lines.push(`- Voice: ${a.voice} (${a.provider}${a.model ? `, ${a.model}` : ""})`);
    if (a.fallbackFrom) {
      lines.push(`- Voice fallback: ${a.fallbackFrom} -> ${a.provider} (${a.fallbackReason ?? "unknown reason"})`);
    }
  } else lines.push("- (no audio)");

  lines.push("", "## Audio", "");
  if (a) {
    lines.push(
      `- Music: ${a.musicTrack}`,
      `- Loudness: ${a.loudness ? `${a.loudness.integratedLufs} LUFS, ${a.loudness.truePeakDb} dBTP` : "n/a"}`,
      `- Trimmed lead-in: ${a.trimmedMs ?? 0} ms`,
      `- Snapped: ${a.sync.snapped}, sync ok: ${a.sync.ok}${a.sync.issues.length ? ` (${a.sync.issues.join("; ")})` : ""}`,
      `- Narration: ${a.audioDurationMs} ms, mix: ${a.mixDurationMs} ms`,
    );
  } else lines.push("- (no audio)");

  lines.push("", "## QA", "");
  if (ctx.qa) {
    lines.push(`- Passed: ${ctx.qa.passed}`);
    for (const c of ctx.qa.checks) lines.push(`- ${c.passed ? "ok" : "FAIL"} ${c.id}: ${c.detail}`);
  } else lines.push("- (not run)");

  lines.push(
    "",
    "## Result",
    "",
    `- Exit code: ${ctx.exitCode}`,
    `- Cleared: ${ctx.cleared}`,
    `- Offline: ${ctx.opts.offline}`,
    `- Record: ${ctx.opts.record}`,
  );
  if (ctx.failure) lines.push(`- Failure: ${ctx.failure.reason} at ${ctx.failure.gate}: ${ctx.failure.issue}`);
  if (ctx.error) lines.push(`- Error: ${ctx.error}`);
  lines.push(`- Stage ms: ${fmt(ctx.stageMs) || "-"}`);

  lines.push("", "## Outputs", "", `- Dir: ${ctx.outDir}`);
  if (ctx.videoPath) lines.push(`- Video: ${ctx.videoPath}`);
  if (ctx.metadata) lines.push(`- Title: ${ctx.metadata.title}`, `- Hashtags: ${ctx.metadata.hashtags.join(" ")}`);
  lines.push("");

  await writeArtifact(ctx, "summary.md", lines.join("\n"));
}
