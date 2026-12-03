import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BEAT_TYPES,
  DEFAULT_PLAN,
  HistoryRecordSchema,
  NEON,
  ScriptLlmSchema,
  ScriptSchema,
  VariationPlanSchema,
  VideoPropsSchema,
  WordsFileSchema,
  buildVideoProps,
  countWords,
  splitBeats,
  type BeatSpec,
} from "../src/index";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const j = (p: string) => JSON.parse(readFileSync(path.join(root, p), "utf8"));

const wordsFile = WordsFileSchema.parse(j("fixtures/short45/words.json"));
const words = wordsFile.words;
const base = ScriptSchema.parse(j("fixtures/short45/script.json"));

/** The spike's 16 beats as typed specs, in order (3, 3, 4, 3, 3 per scene). */
const SPIKE_VISUALS: BeatSpec[] = [
  { type: "object-action", params: { subject: "chair-table", action: "slide-in" } },
  { type: "crossed-out", params: { subject: "MessageCircle", label: "Nobody asked" } },
  { type: "eye", params: { mode: "close" } },
  { type: "kinetic-word", params: { word: "HABIT" } },
  { type: "counter", params: { to: 500, unit: "repetitions" } },
  { type: "chain-reaction", params: { count: 5, startLabel: "Stand up", endLabel: "Push in" } },
  { type: "people-group", params: { count: 4, highlight: 1, links: true } },
  { type: "copy-pair", params: { subject: "chair" } },
  { type: "grid-fill", params: { subject: "chair", count: 9, filled: 9 } },
  { type: "icon-pulse", params: { subject: "Heart", rays: true } },
  { type: "closing-ring", params: { subject: "Check" } },
  { type: "progress-bar", params: { percent: 90, stall: true } },
  { type: "notification-badge", params: { subject: "Bell", count: 3 } },
  { type: "transform", params: { from: "chair", to: "Brain" } },
  { type: "timeline", params: { ticks: ["Child", "Teen", "Adult"], marker: "Years" } },
  { type: "toggle-switch", params: { label: "AUTOPILOT", to: "on" } },
];
const PER_SCENE = [3, 3, 4, 3, 3];
const SPIKE_STARTS = [0, 3566, 5577, 7140, 9830, 14587, 17800, 20176, 22840, 25784, 28613, 31440, 34580, 37013, 40453, 43712];

function withVisuals() {
  let k = 0;
  return {
    ...base,
    scenes: base.scenes.map((sc, i) => {
      const visuals = SPIKE_VISUALS.slice(k, k + PER_SCENE[i]!);
      k += PER_SCENE[i]!;
      return { ...sc, callout: undefined, visuals };
    }),
  };
}

describe("VariationPlan (D-03, D-04)", () => {
  it("DEFAULT_PLAN parses with all 16 beat types and no palette", () => {
    const p = VariationPlanSchema.parse(DEFAULT_PLAN);
    expect(p.beatShortlist).toEqual([...BEAT_TYPES]);
    expect(p.hookBeat).toBe("object-action");
    expect(p.accent).toBe(NEON.accent);
    expect("palette" in p).toBe(false);
    expect("sceneShortlist" in p).toBe(false);
  });

  it("rejects off-palette accents, a hook beat outside the shortlist, short or duplicate shortlists", () => {
    const ok = (o: object) => VariationPlanSchema.safeParse({ ...DEFAULT_PLAN, ...o }).success;
    expect(ok({ accent: NEON.accent2 })).toBe(true);
    expect(ok({ accent: "#FFD23F" })).toBe(false);
    expect(ok({ beatShortlist: BEAT_TYPES.slice(1, 9), hookBeat: "object-action" })).toBe(false);
    expect(ok({ beatShortlist: BEAT_TYPES.slice(0, 7) })).toBe(false);
    expect(ok({ beatShortlist: [...BEAT_TYPES.slice(0, 8), "eye"] })).toBe(false);
    expect(ok({ beatShortlist: BEAT_TYPES.slice(0, 8) })).toBe(true);
  });

  it("parses a legacy plan once the new keys are added, stripping palette and sceneShortlist", () => {
    const legacy = { ...DEFAULT_PLAN, palette: "warm-pastel", sceneShortlist: ["table-chair"] };
    const p = VariationPlanSchema.parse(legacy) as Record<string, unknown>;
    expect("palette" in p).toBe(false);
    expect("sceneShortlist" in p).toBe(false);
  });
});

describe("ScriptSchema visuals (D-02)", () => {
  it("accepts a script with one visual per unit", () => {
    expect(ScriptSchema.safeParse(withVisuals()).success).toBe(true);
  });

  it("rejects mixed scenes with and without visuals", () => {
    const s = withVisuals();
    delete (s.scenes[2] as { visuals?: unknown }).visuals;
    const r = ScriptSchema.safeParse(s);
    expect(r.success).toBe(false);
    expect(r.error!.issues.some((i) => i.path.join(".") === "scenes.2.visuals")).toBe(true);
  });

  it("rejects a visuals count that differs from the unit count, listing the units", () => {
    const s = withVisuals();
    s.scenes[1] = { ...s.scenes[1]!, visuals: s.scenes[1]!.visuals.slice(0, 2) };
    const r = ScriptSchema.safeParse(s);
    expect(r.success).toBe(false);
    const issue = r.error!.issues.find((i) => i.path.join(".") === "scenes.1.visuals")!;
    expect(issue.message).toContain("3");
    expect(issue.message).toContain("One likely reason is habit.");
  });
});

describe("buildVideoProps beats", () => {
  const script = ScriptSchema.parse(withVisuals());
  const props = buildVideoProps(script, words, 48600);
  const beats = props.beats!;

  it("uses the Brian words.json the spike used", () => {
    expect(wordsFile.voice).toBe("Brian");
  });

  it("emits one beat per unit with scene-scoped ids and the visual attached", () => {
    expect(beats).toHaveLength(16);
    expect(beats[0]).toMatchObject({ id: "hook-u0", sceneId: "hook", visual: SPIKE_VISUALS[0] });
    expect(beats[3]!.id).toBe("habit-u0");
    expect(beats.map((b) => b.visual)).toEqual(SPIKE_VISUALS);
    expect(beats.map((b) => b.text)).toEqual(splitBeats(base.scenes.map((s) => s.narration).join(" ")));
  });

  it("starts follow the word timings and match the spike table within 1 ms", () => {
    expect(beats[0]!.startMs).toBe(0);
    beats.forEach((b, i) => expect(Math.abs(b.startMs - SPIKE_STARTS[i]!)).toBeLessThanOrEqual(1));
  });

  it("ends at each unit's last word and covers every word exactly once", () => {
    let cursor = 0;
    for (const b of beats) {
      const n = countWords(b.text);
      if (cursor > 0) expect(b.startMs).toBe(words[cursor]!.startMs);
      expect(b.endMs).toBe(words[cursor + n - 1]!.endMs);
      cursor += n;
    }
    expect(cursor).toBe(words.length);
  });

  it("validates with VideoPropsSchema, and rejects a beat with a bad visual", () => {
    expect(() => VideoPropsSchema.parse(props)).not.toThrow();
    const bad = { ...props, beats: [{ ...beats[0]!, visual: { type: "copy-pair", params: { subject: "<script>" } } }] };
    expect(VideoPropsSchema.safeParse(bad).success).toBe(false);
  });

  it("has no beats key for a Phase 1 script without visuals", () => {
    const flat = buildVideoProps(base, words, 48600) as Record<string, unknown>;
    expect("beats" in flat).toBe(false);
    expect(() => VideoPropsSchema.parse(flat)).not.toThrow();
  });
});

describe("history and LLM schema", () => {
  const rec = {
    runId: "r", date: "2026-12-03", slug: "s", conceptKey: "c", concept: "c", series: "s", family: null,
    mode: "dry", cleared: true, archetype: "a", hookPattern: "h", layout: "l", pacingBeats: 5, loop: false,
    musicTrack: "m", voice: "v", provider: "p", scriptText: "t",
  };
  it("HistoryRecord: palette and sceneTypes optional, beatTypes defaults to [], accent optional", () => {
    const old = HistoryRecordSchema.parse({ ...rec, palette: "p", sceneTypes: ["x"] });
    expect(old.beatTypes).toEqual([]);
    const neu = HistoryRecordSchema.parse({ ...rec, beatTypes: ["eye", "counter"], accent: NEON.accent });
    expect(neu.beatTypes).toEqual(["eye", "counter"]);
    expect(neu.palette).toBeUndefined();
  });

  it("ScriptLlmSchema beats carry role, narration and flat visuals only", () => {
    const v = {
      type: "counter", subject: "none", subject2: "none", mode: "none", label: "times", label2: "",
      ticks: [], count: 0, value: 20, flag: false,
    };
    const llm = {
      beats: [{ role: "hook", narration: "n", visuals: [v] }],
      claims: [], myth_stance: "none", hook_promise: "p", payoff_delivers: "d",
    };
    expect(ScriptLlmSchema.parse(llm).beats[0]).toEqual({ role: "hook", narration: "n", visuals: [v] });
    expect(ScriptLlmSchema.safeParse({ ...llm, beats: [{ ...llm.beats[0], visuals: [{ ...v, subject: "Skull" }] }] }).success).toBe(false);
    expect(ScriptLlmSchema.safeParse({ ...llm, beats: [{ ...llm.beats[0], visuals: [{ ...v, type: "explosion" }] }] }).success).toBe(false);
  });
});
