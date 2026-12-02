import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, ScriptSchema, VariationPlanSchema } from "@pe/core";
import { scriptLlmToScript } from "../src/mapScript";
import { topic } from "./helpers";

const root = path.resolve(__dirname, "../../..");
const llm = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));
const plan = VariationPlanSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/plan.json"), "utf8")));

describe("scriptLlmToScript", () => {
  it("maps fixture to a valid Script", () => {
    const s = scriptLlmToScript(llm, topic, plan);
    expect(ScriptSchema.safeParse(s).success).toBe(true);
    expect(s.id).toBe(topic.slug);
    expect(s.title).toBe(topic.title);
    expect(s.seed).toBe(plan.seed);
    expect(s.accent).toBe(plan.accent);
    expect(s.palette).toBe(plan.palette);
    expect(s.layout).toBe(plan.layout);
    expect(s.tailMs).toBe(600);
    expect(s.scenes.map((x) => x.id)).toEqual(["b0-hook", "b1-habit", "b2-concept", "b3-evidence", "b4-payoff"]);
    expect(s.scenes[2].callout).toEqual({ kind: "pill", text: "Leave it as you found it".slice(0, 28) });
    expect(s.scenes[0].callout).toBeUndefined();
    expect(s.scenes[2].sceneType).toBe("two-figures-bench");
    expect(s.scenes[2].role).toBe("concept");
  });

  it("maps count callouts, omits empty prefix/label, truncates", () => {
    const beats = llm.beats.map((b) => ({ ...b }));
    beats[1] = { ...beats[1], callout_kind: "count", callout_value: 12, callout_prefix: "", callout_label: "" };
    beats[3] = {
      ...beats[3],
      callout_kind: "count",
      callout_value: 3,
      callout_prefix: "~$$$$",
      callout_label: "Favourite behaviour of many neighbours today",
    };
    const s = scriptLlmToScript({ ...llm, beats }, topic, plan);
    expect(s.scenes[1].callout).toEqual({ kind: "count", value: 12 });
    const c = s.scenes[3].callout as { kind: "count"; prefix?: string; label?: string };
    expect(c.prefix).toBe("~$$");
    expect(c.label!.length).toBeLessThanOrEqual(32);
    expect(c.label!.startsWith("Favorite behavior")).toBe(true);
  });

  it("applies US spelling and truncation to pill text, never callout on beat 0", () => {
    const beats = llm.beats.map((b) => ({ ...b }));
    beats[0] = { ...beats[0], callout_kind: "pill", callout_text: "nope" };
    beats[2] = { ...beats[2], callout_kind: "pill", callout_text: "Favourite colour of every neighbour" };
    const s = scriptLlmToScript({ ...llm, beats }, topic, plan);
    expect(s.scenes[0].callout).toBeUndefined();
    const c = s.scenes[2].callout as { kind: "pill"; text: string };
    expect(c.text.length).toBeLessThanOrEqual(28);
    expect(c.text.startsWith("Favorite color")).toBe(true);
  });
});
