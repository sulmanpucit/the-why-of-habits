import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BEAT_ICONS,
  BEAT_LIMITS,
  BEAT_TYPES,
  BeatParamError,
  BeatSpecSchema,
  ICON_NAMES,
  VISUAL_SUBJECTS,
  beatFromLlm,
  beatSpans,
  countWords,
  splitBeats,
  type BeatSpec,
  type LlmVisual,
} from "../src/index";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const short45 = JSON.parse(readFileSync(path.join(root, "fixtures/short45/script.json"), "utf8")) as {
  scenes: { narration: string }[];
};

const VALID: Record<(typeof BEAT_TYPES)[number], BeatSpec["params"]> = {
  "object-action": { subject: "chair-table", action: "slide-in", label: "Push in" },
  "crossed-out": { subject: "MessageCircle", label: "Nobody asked" },
  eye: { mode: "blink" },
  "kinetic-word": { word: "HABIT", tag: "Autopilot" },
  counter: { to: 500, unit: "repetitions", badge: "Same place" },
  "chain-reaction": { count: 5, startLabel: "Stand up", endLabel: "Push in" },
  "people-group": { count: 4, highlight: 3, links: true },
  "copy-pair": { subject: "chair" },
  "grid-fill": { subject: "chair", count: 9, filled: 9, caption: "Everyone" },
  "icon-pulse": { subject: "Heart", rays: true },
  "closing-ring": { subject: "Check" },
  "progress-bar": { percent: 90, stall: true, subject: "table" },
  "notification-badge": { subject: "Bell", count: 3 },
  transform: { from: "chair", to: "Brain" },
  timeline: { ticks: ["Age 5", "Age 15", "Today"], marker: "Years" },
  "toggle-switch": { label: "AUTOPILOT", to: "on" },
};

const spec = (type: string, params: Record<string, unknown>) => ({ type, params });
const ok = (type: string, params: Record<string, unknown>) => BeatSpecSchema.safeParse(spec(type, params)).success;

const flat = (v: Partial<LlmVisual> & { type: LlmVisual["type"] }): LlmVisual => ({
  subject: "none",
  subject2: "none",
  mode: "none",
  label: "",
  label2: "",
  ticks: [],
  count: 0,
  value: 0,
  flag: false,
  ...v,
});

describe("beat library contract (D-03)", () => {
  it("has the 16 types in table order", () => {
    expect(BEAT_TYPES).toEqual([
      "object-action", "crossed-out", "eye", "kinetic-word", "counter", "chain-reaction", "people-group", "copy-pair",
      "grid-fill", "icon-pulse", "closing-ring", "progress-bar", "notification-badge", "transform", "timeline", "toggle-switch",
    ]);
  });

  it("BEAT_ICONS covers ICON_NAMES, has no duplicates, and subjects include the primitives", () => {
    for (const n of ICON_NAMES) expect(BEAT_ICONS).toContain(n);
    expect(new Set(BEAT_ICONS).size).toBe(BEAT_ICONS.length);
    for (const p of ["chair-table", "chair", "table", "figure", "question"]) expect(VISUAL_SUBJECTS).toContain(p);
    expect(new Set(VISUAL_SUBJECTS).size).toBe(VISUAL_SUBJECTS.length);
  });

  it("BEAT_LIMITS matches the D-02 unit rule", () => {
    expect(BEAT_LIMITS).toMatchObject({ label: 14, word: 10, tag: 12, tick: 8, splitWords: 12, minUnitWords: 4, maxUnitWords: 14, maxBeatMs: 5500 });
  });

  it.each(BEAT_TYPES.map((t) => [t]))("parses a valid %s", (t) => {
    expect(BeatSpecSchema.parse(spec(t, VALID[t]))).toEqual(spec(t, VALID[t]));
  });

  it("accepts optional fields omitted", () => {
    expect(ok("object-action", { subject: "chair", action: "drop" })).toBe(true);
    expect(ok("kinetic-word", { word: "habit" })).toBe(true);
    expect(ok("progress-bar", { percent: 0, stall: false })).toBe(true);
  });

  it("rejects an unknown type", () => {
    expect(ok("explosion", { subject: "chair" })).toBe(false);
  });
  it("rejects a subject outside VISUAL_SUBJECTS", () => {
    expect(ok("copy-pair", { subject: "Skull" })).toBe(false);
    expect(ok("transform", { from: "chair", to: "<svg>" })).toBe(false);
  });
  it("rejects a 15-char label", () => {
    expect(ok("crossed-out", { subject: "chair", label: "x".repeat(14) })).toBe(true);
    expect(ok("crossed-out", { subject: "chair", label: "x".repeat(15) })).toBe(false);
  });
  it("rejects a kinetic word with a digit or more than 10 letters", () => {
    expect(ok("kinetic-word", { word: "HABIT2" })).toBe(false);
    expect(ok("kinetic-word", { word: "ABCDEFGHIJK" })).toBe(false);
    expect(ok("kinetic-word", { word: "ABCDEFGHIJ" })).toBe(true);
  });
  it("rejects counter to 0 or 10000", () => {
    expect(ok("counter", { to: 0, unit: "times" })).toBe(false);
    expect(ok("counter", { to: 10000, unit: "times" })).toBe(false);
    expect(ok("counter", { to: 9999, unit: "times" })).toBe(true);
  });
  it("rejects chain count 8", () => {
    expect(ok("chain-reaction", { count: 8, startLabel: "a", endLabel: "b" })).toBe(false);
  });
  it("rejects people highlight >= count", () => {
    expect(ok("people-group", { count: 3, highlight: 3, links: false })).toBe(false);
    expect(ok("people-group", { count: 3, highlight: 2, links: false })).toBe(true);
  });
  it("rejects grid filled > count", () => {
    expect(ok("grid-fill", { subject: "chair", count: 9, filled: 10 })).toBe(false);
  });
  it("rejects timeline with 1 or 5 ticks, and an over-long tick", () => {
    expect(ok("timeline", { ticks: ["a"], marker: "m" })).toBe(false);
    expect(ok("timeline", { ticks: ["a", "b", "c", "d", "e"], marker: "m" })).toBe(false);
    expect(ok("timeline", { ticks: ["a", "123456789"], marker: "m" })).toBe(false);
  });
  it("rejects a label containing <", () => {
    expect(ok("crossed-out", { subject: "chair", label: "<b>hi" })).toBe(false);
    expect(ok("counter", { to: 5, unit: "a<b" })).toBe(false);
  });
});

describe("beatFromLlm", () => {
  it("maps every type per the field table", () => {
    expect(beatFromLlm(flat({ type: "object-action", subject: "chair", mode: "slide-in", label: "Push in" }))).toEqual(
      spec("object-action", { subject: "chair", action: "slide-in", label: "Push in" }),
    );
    expect(beatFromLlm(flat({ type: "kinetic-word", label: "habit", label2: "loop" }))).toEqual(
      spec("kinetic-word", { word: "HABIT", tag: "loop" }),
    );
    expect(beatFromLlm(flat({ type: "counter", value: 499.6, label: "repetitions", label2: "none" }))).toEqual(
      spec("counter", { to: 500, unit: "repetitions" }),
    );
    expect(beatFromLlm(flat({ type: "chain-reaction", count: 5, label: "Stand", label2: "Tuck" }))).toEqual(
      spec("chain-reaction", { count: 5, startLabel: "Stand", endLabel: "Tuck" }),
    );
    expect(beatFromLlm(flat({ type: "people-group", count: 4, value: 0, flag: true }))).toEqual(
      spec("people-group", { count: 4, highlight: 0, links: true }),
    );
    expect(beatFromLlm(flat({ type: "grid-fill", subject: "chair", count: 9, value: 0, label: "" }))).toEqual(
      spec("grid-fill", { subject: "chair", count: 9, filled: 0 }),
    );
    expect(beatFromLlm(flat({ type: "icon-pulse", subject: "Heart", flag: true }))).toEqual(spec("icon-pulse", { subject: "Heart", rays: true }));
    expect(beatFromLlm(flat({ type: "progress-bar", value: 90, flag: true }))).toEqual(spec("progress-bar", { percent: 90, stall: true }));
    expect(beatFromLlm(flat({ type: "notification-badge", subject: "Bell", count: 3 }))).toEqual(
      spec("notification-badge", { subject: "Bell", count: 3 }),
    );
    expect(beatFromLlm(flat({ type: "transform", subject: "chair", subject2: "Brain" }))).toEqual(
      spec("transform", { from: "chair", to: "Brain" }),
    );
    expect(beatFromLlm(flat({ type: "timeline", ticks: ["Age 5", "Today"], label: "Years" }))).toEqual(
      spec("timeline", { ticks: ["Age 5", "Today"], marker: "Years" }),
    );
    expect(beatFromLlm(flat({ type: "toggle-switch", label: "AUTOPILOT", mode: "on" }))).toEqual(
      spec("toggle-switch", { label: "AUTOPILOT", to: "on" }),
    );
    expect(beatFromLlm(flat({ type: "eye", mode: "watch", label: "none" }))).toEqual(spec("eye", { mode: "watch" }));
  });

  it("throws BeatParamError naming the type and field when a required field is missing", () => {
    const e = (() => {
      try {
        beatFromLlm(flat({ type: "transform", subject: "chair" }));
      } catch (err) {
        return err as Error;
      }
    })();
    expect(e).toBeInstanceOf(BeatParamError);
    expect(e!.message).toContain("transform");
    expect(e!.message).toContain("to");
    expect(e!.message).toContain("subject2");
  });

  it("throws on out-of-range values instead of clamping", () => {
    expect(() => beatFromLlm(flat({ type: "counter", value: 12000, label: "times" }))).toThrow(/counter.*to/);
    expect(() => beatFromLlm(flat({ type: "people-group", count: 3, value: 3 }))).toThrow(/people-group.*highlight/);
    expect(() => beatFromLlm(flat({ type: "object-action", subject: "chair", mode: "blink" }))).toThrow(/object-action.*action/);
    expect(() => beatFromLlm(flat({ type: "kinetic-word", label: "autopilots" + "x" }))).toThrow(BeatParamError);
  });
});

describe("beatSpans", () => {
  it("is contiguous from 0, with the last span ending at its own endMs", () => {
    const beats = [
      { startMs: 120, endMs: 3000 },
      { startMs: 3400, endMs: 5000 },
      { startMs: 5500, endMs: 8000 },
    ];
    expect(beatSpans(beats, 8600)).toEqual([
      { fromMs: 0, toMs: 3400 },
      { fromMs: 3400, toMs: 5500 },
      { fromMs: 5500, toMs: 8000 },
    ]);
  });
  it("never yields a negative span", () => {
    const spans = beatSpans([{ startMs: 0, endMs: 100 }, { startMs: 50, endMs: 40 }], 30);
    for (const s of spans) expect(s.toMs).toBeGreaterThanOrEqual(s.fromMs);
    expect(beatSpans([], 1000)).toEqual([]);
  });
});

describe("splitBeats (D-02 unit rule)", () => {
  const narration = short45.scenes.map((s) => s.narration).join(" ");

  it("yields the spike's 16 units on short45", () => {
    const units = splitBeats(narration);
    expect(units).toHaveLength(16);
    expect(units.map((u) => u.split(" ")[0])).toEqual([
      "Why", "Nobody", "Nobody", "One", "Habits", "Standing", "Another", "Many", "and", "Following", "There", "A", "and", "So", "It", "that",
    ]);
  });

  it("merges short sentences into one unit", () => {
    expect(splitBeats("Nobody asked you to push your chair in. You did anyway. Why?")).toEqual([
      "Nobody asked you to push your chair in. You did anyway. Why?",
    ]);
  });

  it("merges a short first sentence forward", () => {
    expect(splitBeats("Why? Nobody asked you to push your chair in.")).toEqual(["Why? Nobody asked you to push your chair in."]);
  });

  it("keeps every token", () => {
    const messy = `  ${narration.replace(/ /g, "  \n")}  `;
    expect(splitBeats(messy).join(" ")).toBe(narration.replace(/\s+/g, " ").trim());
    expect(splitBeats("")).toEqual([]);
  });

  it("splits at the separator closest to the middle when no clause starter follows", () => {
    const units = splitBeats("One two three four, five six seven eight, nine ten eleven twelve thirteen, fourteen fifteen sixteen seventeen.");
    expect(units).toEqual(["One two three four, five six seven eight,", "nine ten eleven twelve thirteen, fourteen fifteen sixteen seventeen."]);
  });

  it("prefers a separator followed by a clause starter", () => {
    const units = splitBeats("One two three four five six, seven eight nine ten, but eleven twelve thirteen fourteen.");
    expect(units).toEqual(["One two three four five six, seven eight nine ten,", "but eleven twelve thirteen fourteen."]);
  });

  it("does not split when a side would have fewer than 4 words", () => {
    const s = "Yes, one two three four five six seven eight nine ten eleven twelve.";
    expect(splitBeats(s)).toEqual([s]);
    expect(countWords(s)).toBe(13);
  });
});
