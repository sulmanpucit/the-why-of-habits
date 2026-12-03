import type { FactcheckLlm, ScriptLlm } from "@pe/core";
import type { VerifiedSource } from "@pe/content/factcheck/citations";
import { buildMetadata } from "@pe/content/metadata";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import type { CheckerAttempt } from "../gates/checker";

/** The checker report for the attempt that produced the final script, if any. */
function finalReport(ctx: DryRunContext): FactcheckLlm | undefined {
  const runs = ctx.gateData.checker as CheckerAttempt[] | undefined;
  if (!Array.isArray(runs) || runs.length === 0) return undefined;
  return (runs.find((r) => r.attempt === ctx.attempts) ?? runs[runs.length - 1])!.report;
}

/**
 * FACT-06: cited = sources verified in this run that a supported claim cites, in claim order.
 * Supported claims come from the checker report; with no report every claim counts.
 * background = the other verified sources (listed only when nothing is cited).
 */
export function selectSources(
  llm: ScriptLlm | undefined,
  verified: VerifiedSource[],
  report: FactcheckLlm | undefined,
): { cited: VerifiedSource[]; background: VerifiedSource[] } {
  const byIndex = new Map(verified.map((s) => [s.index, s]));
  const supported = (k: number) => !report || report.claims.some((c) => c.claim_index === k && c.supported);
  const order: number[] = [];
  (llm?.claims ?? []).forEach((c, k) => {
    if (c.source_index >= 0 && supported(k) && byIndex.has(c.source_index) && !order.includes(c.source_index)) {
      order.push(c.source_index);
    }
  });
  const cited = order.map((i) => byIndex.get(i)!);
  const background = verified.filter((s) => !order.includes(s.index));
  return { cited, background };
}

export async function metadataStage(ctx: DryRunContext): Promise<void> {
  const verified = (ctx.gateData.verifiedSources as VerifiedSource[] | undefined) ?? [];
  const { cited, background } = selectSources(ctx.llm, verified, finalReport(ctx));
  ctx.metadata = buildMetadata({
    topic: ctx.topic,
    script: ctx.script!,
    cited,
    background,
    voice: { provider: ctx.audio?.provider ?? "none", voice: ctx.audio?.voice ?? "none" },
  });
  await writeArtifact(ctx, "metadata.json", ctx.metadata);
}
