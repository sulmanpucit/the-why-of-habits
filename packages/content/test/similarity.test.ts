import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BEAT_TYPES } from "@pe/core";
import { describe, expect, it } from "vitest";
import { SIMILARITY_THRESHOLDS, beatSequenceReport, similarityReport } from "../src/similarity";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const narration = (f: string): string =>
  (JSON.parse(readFileSync(path.join(root, "fixtures", f, "script.json"), "utf8")).scenes as Array<{ narration: string }>)
    .map((s) => s.narration)
    .join(" ");

const short45 = narration("short45");
const short75 = narration("short75");
const rec = (runId: string, scriptText: string) => ({ runId, scriptText });
const brec = (runId: string, beatTypes: string[]) => ({ runId, beatTypes });
const kinds = (issues: string[]) => issues.map((i) => i.split(" (")[0]!.split(":").slice(0, 2).join(":").trim());

/** Replace every tenth word with a different word (a near-duplicate). */
function swapTenPercent(text: string): string {
  return text
    .split(" ")
    .map((w, i) => (i % 10 === 5 ? "banana" : w))
    .join(" ");
}

describe("similarityReport (VAR-04)", () => {
  it("keeps thresholds in one constants object", () => {
    expect(SIMILARITY_THRESHOLDS).toEqual({
      trigramJaccard: 0.12,
      openerOverlap: 0.4,
      hookPrefixWords: 5,
      verbatimRunWords: 8,
      beatBigramJaccard: 0.5,
      beatPrefix: 3,
      window: 30,
    });
  });

  it("two unrelated fixture scripts are far apart and raise no issue", () => {
    const r = similarityReport(short45, [rec("r75", short75)]);
    expect(r.maxTrigram).toBeLessThan(0.05);
    expect(r.issues).toEqual([]);
    expect(r.hookClash).toBe(false);
  });

  it("empty history gives no issue and no match", () => {
    const r = similarityReport(short45, []);
    expect(r).toMatchObject({ maxTrigram: 0, maxOpener: 0, hookClash: false, longestRun: 0, against: null, issues: [] });
  });

  it("flags a near-duplicate (10% of words swapped) as trigram", () => {
    const r = similarityReport(swapTenPercent(short45), [rec("r75", short75), rec("r45", short45)]);
    expect(r.maxTrigram).toBeGreaterThanOrEqual(0.12);
    expect(r.against).toBe("r45");
    expect(kinds(r.issues)).toContain("similarity: trigram");
  });

  it("flags a template clone (same sentence openers, new topic words) as openers", () => {
    const a =
      "Why do we hum in the shower every morning? One likely reason is acoustics. Another part is mood. There may also be a sense of privacy. So the humming is rarely about music.";
    const b =
      "Why do we doodle in meetings without noticing? One likely reason is boredom. Another part is focus. There may also be a sense of control. So the doodle is rarely about drawing.";
    const r = similarityReport(b, [rec("hum", a)]);
    expect(r.maxOpener).toBeGreaterThanOrEqual(0.4);
    expect(kinds(r.issues)).toContain("similarity: openers");
  });

  it("flags the same first five words as a recent hook", () => {
    const a = "Why do some people always hum when they cook dinner at night alone.";
    const b = "Why do some people always tap their feet under the desk at work.";
    const r = similarityReport(b, [rec("hum", a)]);
    expect(r.hookClash).toBe(true);
    expect(kinds(r.issues)).toContain("similarity: hook");
  });

  it("flags a shared eight-word verbatim run", () => {
    const run = "the pause itself becomes the cue for the reach";
    const a = `Cats knead blankets for comfort. Over time ${run}. Owners notice it most at night.`;
    const b = `Phones pull at our attention all day. Somehow ${run}. Nobody plans it that way.`;
    const r = similarityReport(b, [rec("cats", a)]);
    expect(r.longestRun).toBeGreaterThanOrEqual(8);
    expect(kinds(r.issues)).toContain("similarity: verbatim");
  });

  it("only considers the last 30 history entries", () => {
    const filler = Array.from({ length: 30 }, (_, i) => rec(`f${i}`, `Completely different filler text number ${"abcdefghijklmnopqrstuvwxyzabcd"[i]} about weather and gardens ${i}.`));
    const old = similarityReport(short45, [rec("old", short45), ...filler]);
    expect(old.issues).toEqual([]);
    const recent = similarityReport(short45, [...filler.slice(1), rec("new", short45)]);
    expect(recent.against).toBe("new");
    expect(recent.issues.length).toBeGreaterThan(0);
  });
});

describe("beatSequenceReport (VAR-04, D-03)", () => {
  const neon45 = [...BEAT_TYPES];
  // Stride-3 order: the same 16 types, no adjacent pair shared with neon45, different first three.
  const strided = Array.from({ length: 16 }, (_, i) => BEAT_TYPES[(i * 3) % 16]!);

  it("flags an identical sequence", () => {
    const r = beatSequenceReport(neon45, [brec("a", neon45)]);
    expect(r.maxBigram).toBe(1);
    expect(r.against).toBe("a");
    expect(kinds(r.issues)).toContain("similarity: beats");
  });

  it("passes the same types in an order sharing no adjacent pair", () => {
    expect(new Set(strided).size).toBe(16);
    const r = beatSequenceReport(strided, [brec("a", neon45)]);
    expect(r.maxBigram).toBe(0);
    expect(r.prefixClash).toBe(false);
    expect(r.issues).toEqual([]);
  });

  it("flags the same first three types as a recent record", () => {
    const mine = [neon45[0]!, neon45[1]!, neon45[2]!, ...strided.slice(3)];
    const r = beatSequenceReport(mine, [brec("a", neon45)]);
    expect(r.prefixClash).toBe(true);
    expect(kinds(r.issues)).toContain("similarity: beats");
  });

  it("skips records with empty beatTypes and only counts the last 30", () => {
    expect(beatSequenceReport(neon45, [brec("legacy", [])]).issues).toEqual([]);
    const filler = Array.from({ length: 30 }, (_, i) => brec(`f${i}`, i % 2 ? ["eye", "counter"] : ["timeline", "toggle-switch"]));
    expect(beatSequenceReport(neon45, [brec("old", neon45), ...filler]).issues).toEqual([]);
    expect(beatSequenceReport(neon45, [...filler.slice(1), brec("new", neon45)]).against).toBe("new");
  });
});
