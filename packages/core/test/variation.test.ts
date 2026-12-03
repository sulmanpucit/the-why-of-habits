import { describe, expect, it } from "vitest";
import {
  ARCHETYPES,
  BEAT_TYPES,
  HOOK_BEAT_TYPES,
  HOOK_PATTERNS,
  NEON,
  NEON_ACCENTS,
  VARIATION_WINDOWS,
  VariationPlanSchema,
  choosePlan,
  choosePlanWithNotes,
  hashSeed,
  mulberry32,
  pick,
  shuffle,
} from "../src/index";
import type { VariationPlan } from "../src/index";

type Rec = {
  archetype: string;
  layout: string;
  hookPattern: string;
  accent?: string;
  musicTrack: string;
  loop: boolean;
  beatTypes: string[];
  pacingBeats: number;
};

const TRACKS = Array.from({ length: 15 }, (_, i) => `track-${String.fromCharCode(97 + i)}`);
const EVIDENCE = ["robust", "mixed", "speculative"] as const;
const topicAt = (i: number) => ({ evidence: EVIDENCE[i % 3]!, mythCheck: false });

/** A script-like beat sequence built from the plan: hook beat first, then shortlist rotation. */
function beatTypesFor(plan: VariationPlan, units = 13): string[] {
  const rest = plan.beatShortlist.filter((t) => t !== plan.hookBeat);
  const out = [plan.hookBeat as string];
  for (let k = 1; k < units; k++) out.push(rest[(k - 1) % rest.length]!);
  if (plan.loop) out[units - 1] = plan.hookBeat;
  return out;
}

function toRec(plan: VariationPlan): Rec {
  return {
    archetype: plan.archetype,
    layout: plan.layout,
    hookPattern: plan.hookPattern,
    accent: plan.accent,
    musicTrack: plan.musicTrack,
    loop: plan.loop,
    beatTypes: beatTypesFor(plan),
    pacingBeats: plan.pacing.beats,
  };
}

function simulate(n: number, tracks: string[] = TRACKS, seedPrefix = "sim"): VariationPlan[] {
  const history: Rec[] = [];
  const plans: VariationPlan[] = [];
  for (let i = 0; i < n; i++) {
    const plan = choosePlan({ seed: `${seedPrefix}-${i}`, topic: topicAt(i), history, musicTrackIds: tracks });
    plans.push(plan);
    history.push(toRec(plan));
  }
  return plans;
}

const windows = <T>(arr: T[], size: number): T[][] =>
  arr.length < size ? [arr] : arr.slice(0, arr.length - size + 1).map((_, i) => arr.slice(i, i + size));

describe("seeded rng", () => {
  it("hashSeed is deterministic and differs for different strings", () => {
    expect(hashSeed("x")).toBe(hashSeed("x"));
    expect(hashSeed("x")).not.toBe(hashSeed("y"));
    expect(Number.isInteger(hashSeed("2026-12-03:chair"))).toBe(true);
  });

  it("mulberry32 repeats the same sequence in [0,1)", () => {
    const a = mulberry32(hashSeed("x"));
    const b = mulberry32(hashSeed("x"));
    for (let i = 0; i < 200; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("pick and shuffle are seeded and shuffle is a permutation", () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(pick(mulberry32(1), arr)).toBe(pick(mulberry32(1), arr));
    const s = shuffle(mulberry32(7), arr);
    expect([...s].sort()).toEqual(arr);
    expect(shuffle(mulberry32(7), arr)).toEqual(s);
    expect(arr).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("choosePlan", () => {
  it("returns a schema-valid plan, identical for identical input", () => {
    const input = { seed: "2026-12-03:chair", topic: topicAt(0), history: [], musicTrackIds: TRACKS };
    const a = choosePlan(input);
    expect(() => VariationPlanSchema.parse(a)).not.toThrow();
    expect(choosePlan(input)).toEqual(a);
    expect(a.seed).toBe("2026-12-03:chair");
    expect(a).not.toHaveProperty("palette");
    expect(a).not.toHaveProperty("relaxed");
    expect(VARIATION_WINDOWS.shortlistSize).toBe(10);
  });

  it("VAR-02: no archetype+layout pair repeats within any 6 consecutive runs of 40", () => {
    const plans = simulate(40);
    for (const w of windows(plans, VARIATION_WINDOWS.archetypeLayout)) {
      const pairs = w.map((p) => `${p.archetype}|${p.layout}`);
      expect(new Set(pairs).size).toBe(pairs.length);
    }
  });

  it("VAR-03: no hook pattern repeats within 3 runs and all 5 appear in 40 (no question pattern, D-17)", () => {
    for (const prefix of ["sim", "other", "third"]) {
      const plans = simulate(40, TRACKS, prefix);
      for (const w of windows(plans, 3)) expect(new Set(w.map((p) => p.hookPattern)).size).toBe(w.length);
      expect(new Set(plans.map((p) => p.hookPattern))).toEqual(new Set(HOOK_PATTERNS));
      expect(plans.some((p) => (p.hookPattern as string) === "question")).toBe(false);
    }
  });

  it("a legacy question hook in history does not break rotation", () => {
    const legacy: Rec = {
      archetype: "countdown",
      layout: "left-third",
      hookPattern: "question",
      accent: NEON.accent,
      musicTrack: "generated",
      loop: false,
      beatTypes: ["eye", "counter", "timeline"],
      pacingBeats: 5,
    };
    const p = choosePlan({ seed: "legacy-q", topic: topicAt(0), history: [legacy], musicTrackIds: [] });
    expect(HOOK_PATTERNS).toContain(p.hookPattern);
  });

  it("accent alternates and the first run uses NEON.accent", () => {
    const plans = simulate(40);
    expect(plans[0]!.accent).toBe(NEON.accent);
    for (const p of plans) expect(NEON_ACCENTS).toContain(p.accent);
    for (let i = 1; i < plans.length; i++) expect(plans[i]!.accent).not.toBe(plans[i - 1]!.accent);
  });

  it("hook beat is a hook type in the shortlist, avoids the last 3 first beats, and all 8 appear", () => {
    const plans = simulate(40);
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i]!;
      expect(HOOK_BEAT_TYPES).toContain(p.hookBeat);
      expect(p.beatShortlist).toContain(p.hookBeat);
      for (let j = Math.max(0, i - 3); j < i; j++) expect(p.hookBeat).not.toBe(beatTypesFor(plans[j]!)[0]);
    }
    expect(new Set(plans.map((p) => p.hookBeat))).toEqual(new Set(HOOK_BEAT_TYPES));
  });

  it("music: no track repeats within 8 runs; no tracks gives generated", () => {
    const plans = simulate(40);
    for (const w of windows(plans, VARIATION_WINDOWS.music)) {
      expect(new Set(w.map((p) => p.musicTrack)).size).toBe(w.length);
    }
    for (const p of plans) expect(TRACKS).toContain(p.musicTrack);
    expect(simulate(3, []).every((p) => p.musicTrack === "generated")).toBe(true);
  });

  it("beat shortlist: 10 distinct types, drops the previous run's heavy types, covers all 16 within any 5 runs", () => {
    const plans = simulate(40);
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i]!;
      expect(p.beatShortlist.length).toBe(10);
      expect(new Set(p.beatShortlist).size).toBe(10);
      for (const t of p.beatShortlist) expect(BEAT_TYPES).toContain(t);
      if (i > 0) {
        const prev = beatTypesFor(plans[i - 1]!);
        const heavy = [...new Set(prev)].filter((t) => prev.filter((x) => x === t).length >= 3);
        for (const t of heavy) expect(p.beatShortlist).not.toContain(t);
      }
    }
    for (const w of windows(plans, 5)) {
      expect(new Set(w.flatMap((p) => p.beatShortlist))).toEqual(new Set(BEAT_TYPES));
    }
  });

  it("excludes a type the previous video used 3 times", () => {
    const prev: Rec = {
      archetype: "countdown",
      layout: "left-third",
      hookPattern: "number",
      accent: NEON.accent,
      musicTrack: "generated",
      loop: true,
      beatTypes: ["counter", "eye", "counter", "timeline", "counter", "eye", "grid-fill"],
      pacingBeats: 5,
    };
    for (let i = 0; i < 20; i++) {
      const p = choosePlan({ seed: `heavy-${i}`, topic: topicAt(i), history: [prev], musicTrackIds: [] });
      expect(p.beatShortlist).not.toContain("counter");
      expect(p.hookBeat).not.toBe("counter");
    }
  });

  it("VAR-05 under D-17: every video loops with no tail, and pacing stays 5-7 beats", () => {
    expect(VARIATION_WINDOWS).not.toHaveProperty("loopShare");
    for (const prefix of ["sim", "other", "third"]) {
      const plans = simulate(40, TRACKS, prefix);
      for (const p of plans) {
        expect(p.loop).toBe(true);
        expect(p.pacing.tailMs).toBe(0);
        expect(p.pacing.beats).toBeGreaterThanOrEqual(5);
        expect(p.pacing.beats).toBeLessThanOrEqual(7);
      }
      expect(new Set(plans.map((p) => p.pacing.beats)).size).toBe(3);
    }
  });

  it("archetype eligibility follows the topic evidence and myth flag", () => {
    for (let i = 0; i < 60; i++) {
      const spec = choosePlan({ seed: `s-${i}`, topic: { evidence: "speculative", mythCheck: false }, history: [], musicTrackIds: [] });
      expect(["experiment-story", "myth-flip"]).not.toContain(spec.archetype);
      const mixed = choosePlan({ seed: `m-${i}`, topic: { evidence: "mixed", mythCheck: false }, history: [], musicTrackIds: [] });
      expect(mixed.archetype).not.toBe("myth-flip");
      const myth = choosePlan({ seed: `y-${i}`, topic: { evidence: "speculative", mythCheck: true }, history: [], musicTrackIds: [] });
      expect(myth.archetype).toBe("myth-flip");
    }
    const robust = new Set(
      Array.from({ length: 80 }, (_, i) =>
        choosePlan({ seed: `r-${i}`, topic: { evidence: "robust", mythCheck: false }, history: [], musicTrackIds: [] }).archetype,
      ),
    );
    expect(robust).toEqual(new Set(ARCHETYPES));
  });

  it("ignores history records with empty or missing beatTypes", () => {
    const legacy = {
      archetype: "countdown",
      layout: "left-third",
      hookPattern: "question",
      musicTrack: "generated",
      loop: false,
      beatTypes: [] as string[],
      pacingBeats: 5,
    };
    const history = [legacy, { ...legacy, beatTypes: undefined as unknown as string[] }, legacy];
    const p = choosePlan({ seed: "legacy", topic: topicAt(0), history, musicTrackIds: TRACKS });
    expect(() => VariationPlanSchema.parse(p)).not.toThrow();
    expect(p.accent).toBe(NEON.accent);
  });

  it("relaxes a window only when nothing else remains and reports it", () => {
    const history: Rec[] = [];
    for (let i = 0; i < 6; i++) {
      history.push({
        archetype: "myth-flip",
        layout: ["center-hero", "left-third", "right-third", "high-angle"][i % 4]!,
        hookPattern: HOOK_PATTERNS[i % HOOK_PATTERNS.length]!,
        accent: NEON.accent,
        musicTrack: "generated",
        loop: false,
        beatTypes: ["eye", "counter", "timeline"],
        pacingBeats: 6,
      });
    }
    const { plan, relaxed } = choosePlanWithNotes({
      seed: "myth",
      topic: { evidence: "speculative", mythCheck: true },
      history,
      musicTrackIds: [],
    });
    expect(plan.archetype).toBe("myth-flip");
    expect(relaxed).toContain("archetypeLayout");
    const fresh = choosePlanWithNotes({ seed: "fresh", topic: topicAt(0), history: [], musicTrackIds: TRACKS });
    expect(fresh.relaxed).toEqual([]);
  });
});
