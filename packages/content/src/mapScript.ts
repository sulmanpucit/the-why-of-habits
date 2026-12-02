import { ScriptSchema, toUsSpelling } from "@pe/core";
import type { Script, ScriptLlm, Topic, VariationPlan } from "@pe/core";

type Beat = ScriptLlm["beats"][number];

function callout(b: Beat, i: number): Script["scenes"][number]["callout"] {
  if (i === 0 || b.callout_kind === "none") return undefined;
  if (b.callout_kind === "count") {
    const prefix = toUsSpelling(b.callout_prefix).slice(0, 3);
    const label = toUsSpelling(b.callout_label).slice(0, 32);
    return {
      kind: "count",
      value: Math.max(0, b.callout_value),
      ...(prefix ? { prefix } : {}),
      ...(label ? { label } : {}),
    };
  }
  const text = toUsSpelling(b.callout_text).slice(0, 28);
  return text ? { kind: "pill", text } : undefined;
}

export function scriptLlmToScript(llm: ScriptLlm, topic: Topic, plan: VariationPlan): Script {
  const scenes = llm.beats.map((b, i) => {
    const c = callout(b, i);
    return {
      id: `b${i}-${b.role}`,
      narration: b.narration,
      icon: b.icon,
      sceneType: b.scene_type,
      role: b.role,
      ...(c ? { callout: c } : {}),
    };
  });
  return ScriptSchema.parse({
    id: topic.slug,
    title: topic.title,
    seed: plan.seed,
    accent: plan.accent,
    palette: plan.palette,
    layout: plan.layout,
    loop: plan.loop,
    tailMs: plan.pacing.tailMs,
    scenes,
  });
}
