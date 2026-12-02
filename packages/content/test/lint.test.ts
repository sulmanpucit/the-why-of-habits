import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, type ScriptLlm } from "@pe/core";
import { CARE_PATTERN, lintScriptBase } from "../src/lint";

const root = path.resolve(__dirname, "../../..");
const fixture = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));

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

  it("flags British spelling in narration and callout text", () => {
    expect(lintScriptBase(withNarration(1, "Your favourite behaviour.")).some((i) => i.startsWith("spelling:") && i.includes("favourite"))).toBe(true);
    const beats = fixture.beats.map((b) => ({ ...b }));
    beats[2] = { ...beats[2], callout_text: "Colour code" };
    expect(lintScriptBase({ ...fixture, beats }).some((i) => i.startsWith("spelling:") && i.includes("colour"))).toBe(true);
  });

  it("flags care patterns in narration and callouts", () => {
    expect(lintScriptBase(withNarration(1, "This is a disorder.")).some((i) => i.startsWith("care:"))).toBe(true);
    const beats = fixture.beats.map((b) => ({ ...b }));
    beats[2] = { ...beats[2], callout_text: "Seek help" };
    expect(lintScriptBase({ ...fixture, beats }).some((i) => i.startsWith("care:"))).toBe(true);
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

  it("flags callout on beat 0", () => {
    const beats = fixture.beats.map((b) => ({ ...b }));
    beats[0] = { ...beats[0], callout_kind: "pill", callout_text: "x" };
    expect(lintScriptBase({ ...fixture, beats }).some((i) => i.startsWith("callout:"))).toBe(true);
  });
});
