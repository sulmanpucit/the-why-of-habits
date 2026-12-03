import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, ScriptSchema, VariationPlanSchema, WordsFileSchema, countWords, splitBeats, type ScriptLlm } from "@pe/core";
import { scriptLlmToScript } from "../src/mapScript";
import { lintScriptBase } from "../src/lint";
import { topic } from "./helpers";

const root = path.resolve(__dirname, "../../..");
const llm = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));
const plan = VariationPlanSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/plan.json"), "utf8")));
const words = WordsFileSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/words.json"), "utf8")));

type Visual = ScriptLlm["beats"][number]["visuals"][number];
function withVisual(beat: number, k: number, patch: Partial<Visual>): ScriptLlm {
  const beats = llm.beats.map((b) => ({ ...b, visuals: b.visuals.map((v) => ({ ...v })) }));
  beats[beat]!.visuals[k] = { ...beats[beat]!.visuals[k]!, ...patch };
  return { ...llm, beats };
}

describe("offline fixture (neon)", () => {
  it("parses, lints clean, maps to a valid Script and matches words.json token count", () => {
    expect(lintScriptBase(llm)).toEqual([]);
    const s = scriptLlmToScript(llm, topic, plan);
    expect(ScriptSchema.safeParse(s).success).toBe(true);
    expect(llm.beats.map((b) => b.role)).toEqual(["hook", "habit", "concept", "evidence", "payoff"]);
    const tokens = countWords(llm.beats.map((b) => b.narration).join(" "));
    expect(tokens).toBe(words.words.length);
  });

  it("uses at least 8 distinct types, opens with the plan hook beat, never repeats a type in a row, and stays in the shortlist", () => {
    const types = llm.beats.flatMap((b) => b.visuals.map((v) => v.type));
    expect(new Set(types).size).toBeGreaterThanOrEqual(8);
    expect(types[0]).toBe(plan.hookBeat);
    for (let i = 1; i < types.length; i++) expect(types[i]).not.toBe(types[i - 1]);
    for (const t of types) expect(plan.beatShortlist).toContain(t);
  });
});

describe("scriptLlmToScript", () => {
  it("maps fixture to a valid Script with typed visuals and no palette, sceneType or callout", () => {
    const s = scriptLlmToScript(llm, topic, plan);
    expect(s.id).toBe(topic.slug);
    expect(s.title).toBe(topic.title);
    expect(s.seed).toBe(plan.seed);
    expect(s.accent).toBe(plan.accent);
    expect(s.layout).toBe(plan.layout);
    expect(s.tailMs).toBe(0);
    expect(s.loop).toBe(true);
    expect(s.palette).toBeUndefined();
    expect(s.scenes.map((x) => x.id)).toEqual(["b0-hook", "b1-habit", "b2-concept", "b3-evidence", "b4-payoff"]);
    for (const sc of s.scenes) {
      expect(sc.callout).toBeUndefined();
      expect(sc.sceneType).toBeUndefined();
      expect(sc.visuals).toHaveLength(splitBeats(sc.narration).length);
    }
    expect(s.scenes[2]!.role).toBe("concept");
    expect(s.scenes[0]!.visuals![0]).toEqual({ type: "object-action", params: { subject: "chair-table", action: "slide-in" } });
    expect(s.scenes[2]!.visuals![2]).toEqual({ type: "kinetic-word", params: { word: "RULE", tag: "Tidy places" } });
  });

  it("derives the scene icon from the first drawable icon subject, else Brain", () => {
    const s = scriptLlmToScript(llm, topic, plan);
    // Primitives (chair) and non-scene icons are skipped; the first scene icon wins.
    const h = scriptLlmToScript(withVisual(2, 0, { subject: "Hand" }), topic, plan);
    expect(h.scenes[2]!.icon).toBe("Hand");
    // Beat 0: chair-table and Handshake are skipped, the closing-ring Brain is used.
    expect(s.scenes[0]!.icon).toBe("Brain");
    // No subject at all (toggle-switch, counter) falls back to Brain.
    expect(s.scenes[1]!.icon).toBe("Brain");
  });

  it("throws listing the expected count and the units when visuals are misaligned", () => {
    const beats = llm.beats.map((b) => ({ ...b }));
    beats[3] = { ...beats[3]!, visuals: beats[3]!.visuals.slice(0, 2) };
    const err = (() => {
      try {
        scriptLlmToScript({ ...llm, beats }, topic, plan);
      } catch (e) {
        return e as Error;
      }
    })();
    expect(err).toBeInstanceOf(Error);
    expect(err!.message).toContain("beat 3 has 2 visuals");
    expect(err!.message).toContain("give exactly 5 visuals");
    expect(err!.message).toContain('"But here\'s the strange part."');
  });

  it("throws beat <i> visual <k> with the BeatParamError message on a bad param", () => {
    expect(() => scriptLlmToScript(withVisual(3, 1, { count: 99 }), topic, plan)).toThrow(/^beat 3 visual 1: grid-fill: count/);
    expect(() => scriptLlmToScript(withVisual(4, 0, { subject2: "none" }), topic, plan)).toThrow(/beat 4 visual 0: transform: to \(from subject2\)/);
  });

  it("applies US spelling to labels, label2 and ticks", () => {
    const a = scriptLlmToScript(withVisual(3, 0, { label: "Colour" }), topic, plan);
    expect(a.scenes[3]!.visuals![0]).toEqual({ type: "crossed-out", params: { subject: "chair", label: "Color" } });
    const b = scriptLlmToScript(
      withVisual(4, 2, { type: "timeline", subject: "none", ticks: ["Mum", "Today"], label: "Behaviour" }),
      topic,
      plan,
    );
    expect(b.scenes[4]!.visuals![2]).toEqual({ type: "timeline", params: { ticks: ["Mom", "Today"], marker: "Behavior" } });
  });
});
