import { describe, it, expect } from "vitest";
import { ACTIVE_NEON_QUALITY, NEON, NEON_ACCENTS, NEON_QUALITY, contrastRatio } from "../src/index";

describe("neon tokens (D-04)", () => {
  it("captions are readable on the background", () => {
    expect(contrastRatio(NEON.captionText, NEON.bg.center)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(NEON.captionDim, NEON.bg.captionBand)).toBeGreaterThanOrEqual(3.0);
  });
  it("line art colours stand out on the mid background", () => {
    for (const c of [NEON.ink, NEON.accent, NEON.accent2]) expect(contrastRatio(c, NEON.bg.mid)).toBeGreaterThanOrEqual(3.0);
  });
  it("accents are the fixed pair", () => {
    expect(NEON_ACCENTS).toEqual([NEON.accent, NEON.accent2]);
  });
  it("matches the spike Midnight Glow theme and has a valid quality (full again after the grid determinism fix)", () => {
    expect(NEON).toMatchObject({ ink: "#7FE7FF", accent: "#FF4FD8", accent2: "#B8FF5C", captionDim: "#5D6894", sw: 7, drawFrames: 15 });
    expect(NEON_QUALITY).toEqual(["full", "lean"]);
    expect(NEON_QUALITY).toContain(ACTIVE_NEON_QUALITY);
  });
});
