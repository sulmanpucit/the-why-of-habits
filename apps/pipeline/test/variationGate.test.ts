// D-17: every video loops, and the hook pattern governs the twist (sentence 2) only.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TopicsFileSchema, VariationPlanSchema } from "@pe/core";
import { scriptLlmToScript } from "@pe/content/mapScript";
import { describe, expect, it } from "vitest";
import { variationIssues } from "../src/dryrun/gates/variation";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const topic = TopicsFileSchema.parse(readJson(path.join(ROOT, "data/topics.json"))).topics.find((t) => t.slug === "pushing-your-chair-in")!;
const plan = VariationPlanSchema.parse(readJson(path.join(FX, "plan.json")));
const llm = () => readJson(path.join(FX, "llm-script.json"));
const issuesFor = (l: any, p = plan) => variationIssues({ plan: p }, scriptLlmToScript(l, topic, p));

describe("variation gate under D-17", () => {
  it("the fixture plan loops and the fixture script passes", () => {
    expect(plan.loop).toBe(true);
    expect(plan.pacing.tailMs).toBe(0);
    expect(issuesFor(llm())).toEqual([]);
  });

  it("applies the loop-ending rules even when a plan says loop false", () => {
    const l = llm();
    l.beats.at(-1).narration += ".";
    const off = { ...plan, loop: false };
    expect(issuesFor(l, off).some((i) => i.includes("loop ending") && i.includes("stay open"))).toBe(true);
    const l2 = llm();
    l2.beats.at(-1).visuals.at(-1).subject = "figure";
    expect(issuesFor(l2, off).some((i) => i.includes("loop ending") && i.includes("repeat the first visual"))).toBe(true);
  });

  it("checks the hook pattern on the twist line, not the title", () => {
    const l = llm();
    const title = l.beats[0].narration.match(/^.*?\?/)[0];
    l.beats[0].narration = `${title} Because tidy rooms signal a rule. Your brain is quietly closing a loop.`;
    const issues = issuesFor(l);
    expect(issues.some((i) => i.startsWith("variation: beat 0") && i.includes("answer"))).toBe(true);
    const n = issuesFor(llm(), { ...plan, hookPattern: "number" });
    expect(n.some((i) => i.startsWith("variation: beat 0") && i.includes("number"))).toBe(true);
  });
});
