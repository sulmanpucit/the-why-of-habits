import { describe, expect, it } from "vitest";
import { PALETTE_IDS } from "../src/plan";
import { blendHex, contrastRatio } from "../src/contrast";
import { PALETTES, effectiveScrim, getPalette } from "../src/palettes";
import { ACTIVE_CLAY_QUALITY, CLAY_QUALITY } from "../src/render3d";

describe("contrast maths", () => {
  it("white on black is 21", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 1);
  });
  it("identical colours are 1", () => {
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
  });
  it("blendHex composites like CSS alpha", () => {
    expect(blendHex("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(blendHex("#102030", "#FFFFFF", 1)).toBe("#102030");
    expect(blendHex("#102030", "#FFFFFF", 0)).toBe("#ffffff");
  });
});

describe("palettes (D-04, R-8)", () => {
  it("covers all palette ids with warm-pastel and dark-moody moods", () => {
    expect(Object.keys(PALETTES).sort()).toEqual([...PALETTE_IDS].sort());
    const moods = Object.values(PALETTES).map((p) => p.mood);
    expect(moods).toContain("warm-pastel");
    expect(moods).toContain("dark-moody");
  });

  for (const id of PALETTE_IDS) {
    describe(id, () => {
      const p = getPalette(id);
      it("captions reach 4.5:1 and dim words 3:1 over the worst-case scrim", () => {
        const eff = effectiveScrim(p);
        expect(contrastRatio(p.captionText, eff)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.captionDim, eff)).toBeGreaterThanOrEqual(3.0);
      });
      it("accent and alternates reach 3:1 against callout ink", () => {
        expect(contrastRatio(p.accent, p.calloutInk)).toBeGreaterThanOrEqual(3.0);
        expect(p.alternateAccents.length).toBeGreaterThanOrEqual(2);
        for (const a of p.alternateAccents) expect(contrastRatio(a, p.calloutInk)).toBeGreaterThanOrEqual(3.0);
      });
    });
  }
});

describe("clay quality switch", () => {
  it("ACTIVE_CLAY_QUALITY names a defined profile", () => {
    expect(CLAY_QUALITY[ACTIVE_CLAY_QUALITY]).toBeDefined();
  });
});
