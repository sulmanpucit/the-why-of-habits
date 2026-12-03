import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, type ScriptLlm } from "@pe/core";
import { CARE_PATTERN, lintBeats, lintScriptBase } from "../src/lint";

const root = path.resolve(__dirname, "../../..");
const fixture = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));

type Visual = ScriptLlm["beats"][number]["visuals"][number];
function withVisual(beat: number, k: number, patch: Partial<Visual>): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b, visuals: b.visuals.map((v) => ({ ...v })) }));
  beats[beat]!.visuals[k] = { ...beats[beat]!.visuals[k]!, ...patch };
  return { ...fixture, beats };
}

function withNarration(idx: number, text: string): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b }));
  beats[idx] = { ...beats[idx], narration: text };
  return { ...fixture, beats };
}

describe("lintScriptBase", () => {
  it("fixture lints clean", () => {
    expect(lintScriptBase(fixture)).toEqual([]);
  });

  it("flags too short", () => {
    const beats = fixture.beats.map((b) => ({ ...b, narration: "Short one." }));
    const issues = lintScriptBase({ ...fixture, beats });
    expect(issues.some((i) => i.startsWith("length:") && i.includes("target 600-760"))).toBe(true);
  });

  it("flags too long and hard reject length", () => {
    const issues = lintScriptBase(withNarration(1, "word ".repeat(100)));
    expect(issues.some((i) => i.startsWith("length:"))).toBe(true);
    expect(issues.some((i) => i.startsWith("reject-length:"))).toBe(true);
    const base = fixture.beats.map((b) => b.narration.trim()).join(" ").length;
    const need = 800 - (base - fixture.beats[1].narration.length);
    const mid = lintScriptBase(withNarration(1, "x".repeat(need)));
    expect(mid.some((i) => i.startsWith("length:"))).toBe(true);
    expect(mid.some((i) => i.startsWith("reject-length:"))).toBe(false);
  });

  it("flags arc violations", () => {
    const beats = fixture.beats.map((b) => ({ ...b }));
    beats[0].role = "habit";
    beats[4].role = "evidence";
    const issues = lintScriptBase({ ...fixture, beats });
    expect(issues.filter((i) => i.startsWith("arc:")).length).toBeGreaterThanOrEqual(2);
    const noConcept = fixture.beats.map((b) => ({ ...b, role: b.role === "concept" ? ("evidence" as const) : b.role }));
    expect(lintScriptBase({ ...fixture, beats: noConcept }).some((i) => i.includes("missing concept"))).toBe(true);
  });

  it.each(["There are 3 reasons.", "See [1] here.", "a <b> tag", "Nice \u{1F600} one"])("flags bad chars: %s", (t) => {
    expect(lintScriptBase(withNarration(1, t)).some((i) => i.startsWith("chars:"))).toBe(true);
  });

  it("flags British spelling in narration and on-screen labels", () => {
    expect(lintScriptBase(withNarration(1, "Your favourite behaviour.")).some((i) => i.startsWith("spelling:") && i.includes("favourite"))).toBe(true);
    const issues = lintScriptBase(withVisual(2, 0, { label: "Colour code" }));
    expect(issues.some((i) => i.startsWith("beats:") && i.includes("colour"))).toBe(true);
    expect(lintBeats(withVisual(4, 3, { type: "timeline", ticks: ["Mum", "Today"] })).some((i) => i.includes("mum"))).toBe(true);
  });

  it("flags care patterns in narration and on-screen labels", () => {
    expect(lintScriptBase(withNarration(1, "This is a disorder.")).some((i) => i.startsWith("care:"))).toBe(true);
    expect(lintScriptBase(withVisual(2, 1, { label2: "Seek help" })).some((i) => i.startsWith("beats:") && i.includes("Seek help"))).toBe(true);
  });

  it.each(["secure", "procure", "curious", "accurate", "therapeutic", "the bipolarity of magnets", "a disorderly queue"])(
    "no care match for %s",
    (t) => {
      expect(CARE_PATTERN.test(t)).toBe(false);
    },
  );

  it.each(["Cure", "you SHOULD", "a therapist"])("care match for %s", (t) => {
    expect(CARE_PATTERN.test(t)).toBe(true);
  });

  it("flags a visual unit over 14 words and asks to split it", () => {
    const long = "Standing up from a big wooden table can trigger a tiny routine that runs on autopilot.";
    const issues = lintScriptBase(withNarration(1, `${long} Your hands often move before you decide anything.`));
    expect(issues.some((i) => i.startsWith("beats:") && i.includes("16 words") && i.includes("split"))).toBe(true);
  });

  it("flags the same beat type twice in a row, across beat boundaries too", () => {
    // The fixture hook ends on an eye visual (plan 02-10 split the hook into two units).
    const issues = lintBeats(withVisual(1, 0, { type: "eye", subject: "none", mode: "blink", label: "" }));
    expect(issues.some((i) => i.includes("beat 0 visual 1 and beat 1 visual 0 are both eye"))).toBe(true);
    expect(lintBeats(withVisual(3, 1, { type: "grid-fill" })).some((i) => i.includes("both grid-fill"))).toBe(true);
  });

  it.each(["Proof", "evidence", "Science says", "It proves"])("flags an on-screen evidence claim: %s", (label) => {
    expect(lintScriptBase(withVisual(2, 0, { label })).some((i) => i.startsWith("beats:") && i.includes("evidence claim"))).toBe(true);
  });

  it("ignores sentinel labels and has no callout rule", () => {
    expect(lintBeats(fixture)).toEqual([]);
    expect(lintScriptBase(fixture).some((i) => i.startsWith("callout:"))).toBe(false);
  });
});
