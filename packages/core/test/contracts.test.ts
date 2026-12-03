import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  ARCHETYPES, DEFAULT_PLAN, FactcheckLlmSchema, HOOK_PATTERNS, MusicManifestSchema, SCENE_TYPES,
  ScriptLlmSchema, ScriptSchema, TopicSchema, VariationPlanSchema, WordsFileSchema, buildVideoProps,
} from "../src/index";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const j = (p: string) => JSON.parse(readFileSync(path.join(root, p), "utf8"));

describe("Phase 2 contracts", () => {
  it("parses the dry-run fixtures", () => {
    expect(() => ScriptLlmSchema.parse(j("fixtures/dry-run/llm-script.json"))).not.toThrow();
    expect(() => FactcheckLlmSchema.parse(j("fixtures/dry-run/llm-factcheck-pass.json"))).not.toThrow();
    expect(() => VariationPlanSchema.parse(j("fixtures/dry-run/plan.json"))).not.toThrow();
  });
  it("has valid DEFAULT_PLAN and enum sizes", () => {
    expect(() => VariationPlanSchema.parse(DEFAULT_PLAN)).not.toThrow();
    expect(new Set(SCENE_TYPES).size).toBe(12);
    expect(ARCHETYPES.length).toBe(5);
    // D-17: the title question always opens, so "question" is no longer a rotating hook pattern.
    expect(HOOK_PATTERNS.length).toBe(5);
    for (const h of ["contradiction", "scenario", "nobody-tells-you", "number", "confession"]) {
      expect(HOOK_PATTERNS).toContain(h);
    }
    expect(HOOK_PATTERNS).not.toContain("question");
    expect(DEFAULT_PLAN.hookPattern).not.toBe("question");
  });
  it("keeps Phase 1 fixtures parsing with unchanged props shape", () => {
    for (const f of ["short45", "short75", "smoke"]) {
      expect(() => ScriptSchema.parse(j(`fixtures/${f}/script.json`)), f).not.toThrow();
    }
    const script = ScriptSchema.parse(j("fixtures/short45/script.json"));
    const words = WordsFileSchema.parse(j("fixtures/short45/words.json")).words;
    const props = buildVideoProps(script, words, 43000) as Record<string, unknown>;
    for (const k of ["palette", "layout", "loop"]) expect(k in props).toBe(false);
    for (const sc of props.scenes as Record<string, unknown>[]) expect("sceneType" in sc).toBe(false);
    expect(props.tailMs).toBe(600);
  });
  it("passes sceneType, palette and tailMs through to props", () => {
    const script = ScriptSchema.parse(j("fixtures/short45/script.json"));
    const words = WordsFileSchema.parse(j("fixtures/short45/words.json")).words;
    script.scenes[0].sceneType = "table-chair";
    script.palette = "warm-pastel";
    script.tailMs = 300;
    const props = buildVideoProps(script, words, 43000);
    expect(props.scenes[0].sceneType).toBe("table-chair");
    expect(props.palette).toBe("warm-pastel");
    expect(props.tailMs).toBe(300);
  });
  it("rejects non-CC0 or bad-hash music tracks", () => {
    const t = {
      id: "a", file: "a.mp3", title: "t", artist: "x", sourceUrl: "https://x.y/z", license: "CC0-1.0",
      proof: "p", sha256: "a".repeat(64), durationSec: 10, mood: "calm", blocked: false,
    };
    expect(() => MusicManifestSchema.parse({ version: 1, tracks: [t] })).not.toThrow();
    expect(() => MusicManifestSchema.parse({ version: 1, tracks: [{ ...t, license: "CC-BY-4.0" }] })).toThrow();
    expect(() => MusicManifestSchema.parse({ version: 1, tracks: [{ ...t, sha256: "abc" }] })).toThrow();
  });
  it("rejects unsafe topic slugs", () => {
    const t = {
      slug: "ok-slug", order: 1, series: "s", title: "Why?", hook: "h", concept: "c", conceptKey: "c",
      family: null, mythCheck: false,
      sources: [{ authors: "a", year: 1990, title: "t", venue: "v", doi: "10.1037/x", url: "https://doi.org/10.1037/x", verified: true }],
      evidence: "mixed", visualIdea: "v", notes: "n", status: "queued",
    };
    expect(() => TopicSchema.parse(t)).not.toThrow();
    expect(() => TopicSchema.parse({ ...t, slug: "Bad" })).toThrow();
    expect(() => TopicSchema.parse({ ...t, slug: "a/b" })).toThrow();
  });
});
