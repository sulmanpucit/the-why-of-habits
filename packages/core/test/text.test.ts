import { describe, it, expect } from "vitest";
import { BRITISH_TO_US, findBritishSpellings, normalizeTokens, tokenJaccard, toUsSpelling } from "../src/index";

describe("text utils", () => {
  it("converts British to US spelling", () => {
    expect(toUsSpelling("favourite behaviour, realise maths")).toBe("favorite behavior, realize math");
  });
  it("preserves case", () => {
    expect(toUsSpelling("Behaviour and COLOUR")).toBe("Behavior and COLOR");
  });
  it("finds British spellings and returns [] for US text", () => {
    expect(findBritishSpellings("We realise the neighbourhood")).toEqual(["realise"]);
    expect(findBritishSpellings("We realize the favorite behavior")).toEqual([]);
  });
  it("computes token jaccard", () => {
    expect(tokenJaccard("a b c", "a b d")).toBe(0.5);
    expect(tokenJaccard("", "")).toBe(0);
  });
  it("normalizes tokens", () => {
    expect(normalizeTokens("Hello,  World!")).toEqual(["hello", "world"]);
  });
  it("has at least 40 entries incl. -ised and -isation forms", () => {
    expect(Object.keys(BRITISH_TO_US).length).toBeGreaterThanOrEqual(40);
    expect(BRITISH_TO_US.organised).toBe("organized");
    expect(BRITISH_TO_US.organisation).toBe("organization");
  });
});
