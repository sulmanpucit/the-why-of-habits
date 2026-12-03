import { QaReportSchema } from "@pe/core";
import type { RunRecord } from "@pe/core";
import { runQa } from "@pe/qa/runQa";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import { log } from "../context";
import { EXIT_CODES } from "../types";

/**
 * QA gate (plan 02-10): the ten checks of @pe/qa on the final MP4 plus props, or deps.qa when a
 * test injects one. The run passed in is the RunRecord built so far (voice, provider, fallback).
 * Any failing check sets exit 12, so the run cannot be cleared.
 */
export async function qaStage(ctx: DryRunContext, buildRun: () => RunRecord): Promise<void> {
  const qa = ctx.deps.qa ?? runQa;
  const report = await qa({ videoPath: ctx.videoPath!, props: ctx.props!, mixPath: ctx.audio!.mixPath, run: buildRun() });
  ctx.qa = QaReportSchema.parse(report);
  await writeArtifact(ctx, "qa.json", ctx.qa);
  const failed = ctx.qa.checks.filter((c) => !c.passed);
  if (!ctx.qa.passed) {
    ctx.exitCode = EXIT_CODES.qa;
    log(ctx, `QA failed: ${failed.map((c) => c.id).join(", ") || "(no failing check reported)"}`);
    for (const c of failed) log(ctx, `QA ${c.id}: ${c.detail}`);
  } else {
    log(ctx, `QA passed: ${ctx.qa.checks.length} checks`);
  }
}
