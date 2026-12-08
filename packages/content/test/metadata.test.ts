import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, VariationPlanSchema, findBritishSpellings } from "@pe/core";
import { scriptLlmToScript } from "../src/mapScript";
import { DISCLAIMER_LINE, buildMetadata } from "../src/metadata";
import { SERIES_HASHTAGS, seriesHashtag } from "../src/series";
import { topic } from "./helpers";

const root = path.resolve(__dirname, "../../..");
const llm = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));
const plan = VariationPlanSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/plan.json"), "utf8")));
const script = scriptLlmToScript(llm, topic, plan);
const voice = { provider: "edge", voice: "en-GB-RyanNeural" };

describe("buildMetadata", () => {
  const m = buildMetadata({ topic, script, sources: topic.sources, voice });

  it("title and hashtags", () => {
    expect(m.title).toBe(topic.title);
    expect(m.hashtags[0]).toBe("#Shorts");
    expect(m.hashtags.length).toBeGreaterThanOrEqual(3);
    expect(m.hashtags.length).toBeLessThanOrEqual(5);
    expect(m.hashtags).toContain("#EverydayAutopilot");
    expect(new Set(m.hashtags).size).toBe(m.hashtags.length);
  });

  it("concept tags use whole words only, without filler words", () => {
    const t = (conceptKey: string) => buildMetadata({ topic: { ...topic, conceptKey }, script, sources: topic.sources, voice }).hashtags;
    expect(t("underestimating-others-willingness-to-help")).toContain("#UnderestimatingOthers");
    expect(t("ghosting-as-avoidant-relationship-dissolution")).toContain("#GhostingAvoidantRelationship");
    expect(t("pet-directed-speech")).toContain("#PetDirectedSpeech");
    expect(t("pet-directed-speech")).not.toContain("#Directed");
  });

  it("description layout", () => {
    const lines = m.description.split("\n");
    // D-17: the opening sentence is the title question.
    expect(lines[0]).toBe("Why do people push their chair in when they leave?");
    expect(lines[1]).toBe("");
    expect(lines[2]).toBe("So that little push isn't really about the chair.");
    expect(lines[4]).toBe("Sources:");
    expect(lines[5]).toBe("Keizer et al. (2008). The spreading of disorder. Science. https://doi.org/10.1126/science.1161405");
    expect(m.description).toContain("Series: Everyday Autopilot");
    expect(m.description).toContain(DISCLAIMER_LINE);
    expect(m.description).toContain("Script and voice are AI-assisted.");
    expect(lines[lines.length - 1]).toBe(m.hashtags.join(" "));
  });

  it("policy constraints", () => {
    expect(m.description).not.toMatch(/[<>]/);
    expect(findBritishSpellings(m.description)).toEqual([]);
    expect(Buffer.byteLength(m.description, "utf8")).toBeLessThanOrEqual(5000);
  });

  it("strips angle brackets and uses US spelling in title", () => {
    const t = { ...topic, title: "Why is your <favourite> colour so odd?" };
    expect(buildMetadata({ topic: t, script, sources: [], voice }).title).toBe("Why is your favorite color so odd?");
  });

  it("throws on titles of 100+ chars", () => {
    const t = { ...topic, title: "a".repeat(100) + "?" };
    expect(() => buildMetadata({ topic: t, script, sources: [], voice })).toThrow();
  });

  it("zero sources uses fallback line", () => {
    const d = buildMetadata({ topic, script, sources: [], voice }).description;
    expect(d).toContain("Sources:\nSee the research linked in the series notes.");
  });
});

describe("series hashtags", () => {
  it("defines 8 series and throws on unknown", () => {
    expect(Object.keys(SERIES_HASHTAGS)).toHaveLength(8);
    expect(seriesHashtag("Pets & Us")).toBe("#PetsAndUs");
    expect(() => seriesHashtag("Nope")).toThrow();
  });
});
