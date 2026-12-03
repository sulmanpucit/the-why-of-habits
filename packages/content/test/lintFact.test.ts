import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, TopicsFileSchema, type ScriptLlm, type Topic } from "@pe/core";
import { BANNED_PHRASES, HEDGES, PATHOLOGY_PATTERN, factLintGate, lintFact, lintScriptBase } from "../src/lint";
import { loadDenylist } from "../src/factcheck/denylist";

const root = path.resolve(__dirname, "../../..");
const readLlm = (f: string): ScriptLlm =>
  ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run", f), "utf8")));
const fixture = readLlm("llm-script.json");
const topics = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(root, "data/topics.json"), "utf8"))).topics;
const chair: Topic = topics.find((t) => t.slug === "pushing-your-chair-in")!;

function withBeat(idx: number, narration: string): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b }));
  beats[idx] = { ...beats[idx]!, narration };
  return { ...fixture, beats };
}
const has = (issues: string[], prefix: string) => issues.some((i) => i.startsWith(prefix));

describe("lintFact hedging and banned phrases (FACT-04, D-12)", () => {
  it("the canned fixture is clean", () => {
    expect(lintFact(fixture, chair)).toEqual([]);
  });

  it("exports the hedge and banned lists", () => {
    expect(HEDGES).toContain("one study");
    expect(HEDGES).toContain("no one has studied");
    expect(BANNED_PHRASES).toContain("science proves");
  });

  it("flags 'research shows' on a mixed claim", () => {
    const llm = withBeat(3, "Research shows people littered less in a clean place. In a messy one, they littered more. Another found mess can spread.");
    expect(has(lintFact(llm, chair), "hedging:")).toBe(true);
  });

  it("flags 'studies show' on a speculative claim", () => {
    const llm = withBeat(2, "Studies show chairs matter, and psychologists have studied norms. Tidy places can quietly signal a rule: leave it as you found it.");
    expect(has(lintFact(llm, chair), "hedging:")).toBe(true);
  });

  it("flags a mixed claim whose beat carries no hedge at all", () => {
    const llm = withBeat(3, "People littered less in a clean place. In a messy one, they littered more. Mess spreads to other rule breaks.");
    expect(lintFact(llm, chair).some((i) => i.startsWith("hedging:") && i.includes("beat 3"))).toBe(true);
  });

  it("allows 'research shows' for a robust claim", () => {
    const llm: ScriptLlm = {
      ...withBeat(3, "Research shows people littered less in a clean place. In a messy one, they littered more. Another found mess can spread."),
      claims: [fixture.claims[1]!],
    };
    expect(lintFact(llm, chair)).toEqual([]);
  });

  it("flags banned overclaims anywhere in the narration", () => {
    for (const p of ["Science proves it.", "It's proven, really.", "This always works for everyone.", "Scientists proved this long ago."]) {
      const llm = withBeat(4, `Pushing a chair in costs almost nothing. ${p}`);
      expect(has(lintFact(llm, chair), "banned:"), p).toBe(true);
    }
  });
});

describe("lintFact citations (no invented studies)", () => {
  it("flags a year that is not the year of a cited source", () => {
    const llm = withBeat(3, "A study from 2014 found people littered less in a clean place. In a messy one, they littered more.");
    expect(has(lintFact(llm, chair), "citation:")).toBe(true);
  });

  it("allows the year of a cited source", () => {
    const llm = withBeat(3, "One study from 1990 found people littered less in a clean setting. In a messy one, they littered more. Another can spread.");
    expect(has(lintFact(llm, chair), "citation:")).toBe(false);
  });

  it("flags an author surname whose source is not cited", () => {
    const llm = withBeat(3, "One study by Volker found people littered less in a clean setting. In a messy one, they littered more. It can spread.");
    expect(lintFact(llm, chair).some((i) => i.startsWith("citation:") && i.includes("Volker"))).toBe(true);
  });

  it("allows the surname of a cited source", () => {
    const llm = withBeat(3, "One study by Cialdini found people littered less in a clean setting. In a messy one, they littered more. It can spread.");
    expect(has(lintFact(llm, chair), "citation:")).toBe(false);
  });

  it("flags 'et al' in narration", () => {
    const llm = withBeat(3, "Cialdini et al found people littered less in a clean setting. One study can spread.");
    expect(has(lintFact(llm, chair), "citation:")).toBe(true);
  });

  it("flags a source_index past the end of the source list", () => {
    const llm: ScriptLlm = { ...fixture, claims: [{ ...fixture.claims[1]!, source_index: chair.sources.length }] };
    expect(has(lintFact(llm, chair), "citation:")).toBe(true);
  });
});

describe("lintFact care and pathology (SCRIPT-04, D-14)", () => {
  it("flags pathologizing labels", () => {
    for (const w of ["narcissist", "toxic", "red flag", "mentally ill", "symptoms"]) {
      const llm = withBeat(4, `Pushing a chair in is probably habit. It is not a ${w} thing.`);
      expect(has(lintFact(llm, chair), "care:"), w).toBe(true);
    }
    expect(PATHOLOGY_PATTERN.test("toxicology")).toBe(false);
  });

  it("the medical regression fixture gets care issues", () => {
    const med = readLlm("llm-script-medical.json");
    expect(has(lintFact(med, chair), "care:")).toBe(true);
    expect(has(lintScriptBase(med), "care:")).toBe(true);
  });
});

describe("factLintGate", () => {
  const gate = factLintGate(chair, loadDenylist());
  const check = (llm: ScriptLlm) => gate.check({ attempt: 1, llm, script: {} as never });

  it("is named lint-fact with exit code 10", () => {
    expect(gate.name).toBe("lint-fact");
    expect(gate.exitCode).toBe(10);
  });

  it("passes the fixture, rewrites overclaims and rejects an asserted myth", async () => {
    expect((await check(fixture)).status).toBe("pass");
    expect((await check(withBeat(4, "Science proves it. Pushing a chair in costs nothing."))).status).toBe("rewrite");
    expect((await check(readLlm("llm-script-myth.json"))).status).toBe("reject");
  });
});
