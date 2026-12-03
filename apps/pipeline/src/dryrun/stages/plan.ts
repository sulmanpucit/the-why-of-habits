import { VariationPlanSchema, choosePlanWithNotes } from "@pe/core";
import { loadMusicManifest } from "@pe/audio";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import { log } from "../context";
import { MUSIC_DIR } from "./audio";

/**
 * Seeded variation plan (VAR-01..03, VAR-05). History windows steer every axis; the plan is frozen
 * into plan.json (with any relaxed windows) and flows into the script prompt and render props.
 */
export async function planStage(ctx: DryRunContext): Promise<void> {
  const { opts, topic } = ctx;
  const seed = opts.seed ?? `${opts.date}:${topic.slug}`;
  const manifest = await loadMusicManifest(MUSIC_DIR);
  const musicTrackIds = manifest.tracks.filter((t) => !t.blocked).map((t) => t.id);
  const { plan, relaxed } = choosePlanWithNotes({ seed, topic, history: ctx.history, musicTrackIds });
  ctx.plan = VariationPlanSchema.parse({ ...plan, ...(opts.planOverride ?? {}) });
  if (relaxed.length > 0) log(ctx, `variation windows relaxed: ${relaxed.join(", ")}`);
  await writeArtifact(ctx, "plan.json", relaxed.length > 0 ? { ...ctx.plan, relaxed } : ctx.plan);
}
