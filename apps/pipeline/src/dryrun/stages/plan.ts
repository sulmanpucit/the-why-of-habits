import { DEFAULT_PLAN, VariationPlanSchema } from "@pe/core";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";

// STUB: replaced by plan 02-11 (seeded variation planner). Uses DEFAULT_PLAN plus any override.
export async function planStage(ctx: DryRunContext): Promise<void> {
  const { opts, topic } = ctx;
  ctx.plan = VariationPlanSchema.parse({
    ...DEFAULT_PLAN,
    seed: opts.seed ?? `${opts.date}:${topic.slug}`,
    ...(opts.planOverride ?? {}),
  });
  await writeArtifact(ctx, "plan.json", ctx.plan);
}
