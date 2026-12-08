import { BeatParamError, ICON_NAMES, ScriptSchema, beatFromLlm, splitBeats, toUsSpelling } from "@pe/core";
import type { BeatSpec, IconName, LlmVisual, Script, ScriptLlm, Topic, VariationPlan } from "@pe/core";

type Beat = ScriptLlm["beats"][number];

const usLabels = (v: LlmVisual): LlmVisual => ({
  ...v,
  label: toUsSpelling(v.label),
  label2: toUsSpelling(v.label2),
  ticks: v.ticks.map(toUsSpelling),
});

/** Flat LLM visuals -> typed BeatSpecs, one per splitBeats unit. Errors become `[map]` rewrite feedback. */
function mapVisuals(b: Beat, i: number): BeatSpec[] {
  const units = splitBeats(b.narration);
  // Extra visuals beyond the sentence units are dropped (auto-fix); too few still asks for a repair.
  if (b.visuals.length > units.length) b = { ...b, visuals: b.visuals.slice(0, units.length) };
  if (b.visuals.length !== units.length) {
    throw new Error(
      `beat ${i} has ${b.visuals.length} visuals but its narration has ${units.length} units; give exactly ${units.length} visuals, one per unit: ${units
        .map((u, k) => `${k + 1}) "${u}"`)
        .join(" ")}`,
    );
  }
  return b.visuals.map((v, k) => {
    try {
      return beatFromLlm(usLabels(v));
    } catch (err) {
      if (err instanceof BeatParamError) throw new Error(`beat ${i} visual ${k}: ${err.message}`);
      throw err;
    }
  });
}

const SCENE_ICONS: ReadonlySet<string> = new Set(ICON_NAMES);

/** Legacy scene icon: the first visual subject the Phase 1 icon scene can draw, else Brain. */
function sceneIcon(visuals: BeatSpec[]): IconName {
  for (const v of visuals) {
    const p = v.params as Record<string, unknown>;
    for (const key of ["subject", "from", "to"]) {
      const s = p[key];
      if (typeof s === "string" && SCENE_ICONS.has(s)) return s as IconName;
    }
  }
  return "Brain";
}

export function scriptLlmToScript(llm: ScriptLlm, topic: Topic, plan: VariationPlan): Script {
  const scenes = llm.beats.map((b, i) => {
    const visuals = mapVisuals(b, i);
    return {
      id: `b${i}-${b.role}`,
      narration: b.narration,
      icon: sceneIcon(visuals),
      role: b.role,
      visuals,
    };
  });
  return ScriptSchema.parse({
    id: topic.slug,
    title: topic.title,
    seed: plan.seed,
    accent: plan.accent,
    layout: plan.layout,
    loop: true, // D-17: every video loops back into the title question
    tailMs: plan.pacing.tailMs,
    scenes,
  });
}
