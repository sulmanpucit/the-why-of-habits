import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, VariationPlanSchema, findBritishSpellings } from "@pe/core";
import type { VerifiedSource } from "../src/factcheck/citations";
import { scriptLlmToScript } from "../src/mapScript";
import { AI_LINE, DISCLAIMER_LINE, buildMetadata } from "../src/metadata";
import { topic } from "./helpers";

const root = path.resolve(__dirname, "../../..");
const llm = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));
const plan = VariationPlanSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/plan.json"), "utf8")));
const script = scriptLlmToScript(llm, topic, plan);
const voice = { provider: "edge", voice: "en-GB-RyanNeural" };

const vs = (index: number, doi: string, authors: string, year: number | null, title: string, venue: string): VerifiedSource => ({
  index,
  doi,
  title,
  year,
  authors,
  venue,
  abstract: null,
  corrections: 0,
});
const cialdini = vs(0, "10.1037/0022-3514.58.6.1015", "Cialdini, Robert B.; Reno, Raymond R.; Kallgren, Carl A.", 1990, "A focus theory of normative conduct", "Journal of Personality and Social Psychology");
const keizer = vs(1, "10.1126/science.1161405", "Keizer, Kees; Lindenberg, Siegwart; Steg, Linda", 2008, "The spreading of disorder", "Science");
const volker = vs(3, "10.15195/v4.a22", "Volker, Beate", 2017, "Revisiting Broken Windows", "Sociological Science");

const sourcesBlock = (d: string) => d.split("\n\n").find((p) => p.startsWith("Sources:"))!;

describe("buildMetadata with verified sources (FACT-06)", () => {
  it("lists cited sources in the given (claim) order, in the citation format", () => {
    const m = buildMetadata({ topic, script, cited: [keizer, cialdini], background: [volker], voice });
    const lines = sourcesBlock(m.description).split("\n");
    expect(lines[0]).toBe("Sources:");
    expect(lines[1]).toBe("Keizer et al. (2008). The spreading of disorder. Science. https://doi.org/10.1126/science.1161405");
    expect(lines[2]).toBe(
      "Cialdini et al. (1990). A focus theory of normative conduct. Journal of Personality and Social Psychology. https://doi.org/10.1037/0022-3514.58.6.1015",
    );
    expect(lines).toHaveLength(3);
  });

  it("does not list background reading when something is cited", () => {
    const m = buildMetadata({ topic, script, cited: [cialdini], background: [volker], voice });
    expect(m.description).not.toContain("10.15195/v4.a22");
    expect(m.description).not.toContain("Further reading");
  });

  it("falls back to verified background reading when nothing is cited", () => {
    const m = buildMetadata({ topic, script, cited: [], background: [volker, keizer], voice });
    const block = sourcesBlock(m.description).split("\n");
    expect(block[0]).toBe("Sources:");
    expect(block[1]).toBe("Further reading:");
    expect(block[2]).toBe("Volker (2017). Revisiting Broken Windows. Sociological Science. https://doi.org/10.15195/v4.a22");
    expect(block[3]).toContain("https://doi.org/10.1126/science.1161405");
  });

  it("never lists a source it was not given (unverified sources never appear)", () => {
    const m = buildMetadata({ topic, script, cited: [cialdini], background: [], voice });
    // topic.sources (helpers) carries Keizer as verified: true, but only the verified list counts.
    expect(m.description).not.toContain("10.1126/science.1161405");
    expect(m.description.match(/https:\/\/doi\.org\//g)).toHaveLength(1);
  });

  it("with no verified sources at all, uses the fallback line", () => {
    const m = buildMetadata({ topic, script, cited: [], background: [], voice });
    expect(sourcesBlock(m.description)).toBe("Sources:\nSee the research linked in the series notes.");
  });

  it("a null year prints n.d.", () => {
    const m = buildMetadata({ topic, script, cited: [{ ...volker, year: null }], voice });
    expect(m.description).toContain("Volker (n.d.). Revisiting Broken Windows.");
  });

  it("keeps the series line, disclaimer, AI line and policy limits (R-9)", () => {
    const m = buildMetadata({ topic, script, cited: [cialdini, keizer], background: [volker], voice });
    expect(m.description).toContain("Series: Everyday Autopilot");
    expect(m.description).toContain(DISCLAIMER_LINE);
    expect(DISCLAIMER_LINE).toBe("General psychology, not medical advice.");
    expect(m.description).toContain(AI_LINE);
    expect(m.description).not.toMatch(/[<>]/);
    expect(findBritishSpellings(m.description)).toEqual([]);
    expect(Buffer.byteLength(m.description, "utf8")).toBeLessThanOrEqual(5000);
    expect(m.hashtags.length).toBeGreaterThanOrEqual(3);
    expect(m.hashtags.length).toBeLessThanOrEqual(5);
  });

  it("does not double the period after a title that ends with one", () => {
    const m = buildMetadata({ topic, script, cited: [{ ...cialdini, title: "A focus theory of normative conduct." }], voice });
    expect(m.description).toContain("A focus theory of normative conduct. Journal of Personality");
    expect(m.description).not.toContain("..");
  });

  it("strips angle brackets from a source title", () => {
    const m = buildMetadata({ topic, script, cited: [{ ...cialdini, title: "A <focus> theory" }], voice });
    expect(m.description).toContain("A focus theory");
    expect(m.description).not.toMatch(/[<>]/);
  });
});
