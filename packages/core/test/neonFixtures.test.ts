import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BEAT_TYPES, ScriptSchema, WordsFileSchema, countWords, splitBeats, type BeatSpec } from "../src/index";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const j = (p: string) => JSON.parse(readFileSync(path.join(root, p), "utf8"));
const joined = (s: { scenes: { narration: string }[] }) => s.scenes.map((sc) => sc.narration).join(" ");

const PAIRS = [
  ["neon45", "short45"],
  ["neon75", "short75"],
] as const;

const SPIKE_ORDER = [
  "object-action",
  "crossed-out",
  "eye",
  "kinetic-word",
  "counter",
  "chain-reaction",
  "people-group",
  "copy-pair",
  "grid-fill",
  "icon-pulse",
  "closing-ring",
  "progress-bar",
  "notification-badge",
  "transform",
  "timeline",
  "toggle-switch",
];

const visualsOf = (name: string): BeatSpec[] => {
  const s = ScriptSchema.parse(j(`fixtures/${name}/script.json`));
  return s.scenes.flatMap((sc) => sc.visuals ?? []);
};

describe.each(PAIRS)("fixture %s (from %s)", (neon, src) => {
  it("parses with ScriptSchema and has one visual per splitBeats unit in every scene", () => {
    const s = ScriptSchema.parse(j(`fixtures/${neon}/script.json`));
    for (const sc of s.scenes) {
      expect(sc.visuals, sc.id).toBeDefined();
      expect(sc.visuals!.length, sc.id).toBe(splitBeats(sc.narration).length);
    }
  });

  it("keeps the source narration byte-identical and matches words.json", () => {
    const s = ScriptSchema.parse(j(`fixtures/${neon}/script.json`));
    const source = ScriptSchema.parse(j(`fixtures/${src}/script.json`));
    expect(joined(s)).toBe(joined(source));
    const words = WordsFileSchema.parse(j(`fixtures/${neon}/words.json`)).words;
    expect(countWords(joined(s))).toBe(words.length);
    for (const f of ["words.json", "narration.mp3"]) {
      expect(existsSync(path.join(root, "fixtures", neon, f)), f).toBe(true);
      expect(readFileSync(path.join(root, "fixtures", neon, f)).equals(readFileSync(path.join(root, "fixtures", src, f))), f).toBe(true);
    }
  });
});

describe("neon45 (spike reproduction)", () => {
  it("has 16 units in the spike order, every beat type once", () => {
    const types = visualsOf("neon45").map((v) => v.type);
    expect(types).toEqual(SPIKE_ORDER);
    expect(new Set(types).size).toBe(BEAT_TYPES.length);
  });
});

describe("neon75 (render worst case)", () => {
  it("uses all 16 beat types at least once", () => {
    const v = visualsOf("neon75");
    for (const t of BEAT_TYPES) expect(v.some((x) => x.type === t), t).toBe(true);
  });
  it("repeats the heaviest types at their maximum sizes", () => {
    const v = visualsOf("neon75");
    const gridMax = v.filter((x) => x.type === "grid-fill" && x.params.count === 20);
    const people5 = v.filter((x) => x.type === "people-group" && x.params.count === 5);
    const chain7 = v.filter((x) => x.type === "chain-reaction" && x.params.count === 7);
    expect(gridMax.length).toBeGreaterThanOrEqual(2);
    expect(people5.length).toBeGreaterThanOrEqual(1);
    expect(chain7.length).toBeGreaterThanOrEqual(1);
  });
  it("never shows the same type twice in a row", () => {
    const v = visualsOf("neon75");
    for (let i = 1; i < v.length; i++) expect(v[i]!.type, `units ${i - 1}/${i}`).not.toBe(v[i - 1]!.type);
  });
});
