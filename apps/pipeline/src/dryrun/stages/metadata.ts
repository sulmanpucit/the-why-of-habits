import { buildMetadata } from "@pe/content/metadata";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";

// STUB: replaced by plan 02-12 (metadata from checker-verified sources). Uses topic sources marked verified.
export async function metadataStage(ctx: DryRunContext): Promise<void> {
  const { topic } = ctx;
  ctx.metadata = buildMetadata({
    topic,
    script: ctx.script!,
    sources: topic.sources.filter((s) => s.verified),
    voice: { provider: ctx.audio?.provider ?? "none", voice: ctx.audio?.voice ?? "none" },
  });
  await writeArtifact(ctx, "metadata.json", ctx.metadata);
}
