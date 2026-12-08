import { CONTENT_CX } from "../src/neon/layout";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FRAME, NEON } from "@pe/core";
import { FADE, gridStrokes } from "../src/neon/Background";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(here, "../src/neon/Background.tsx"), "utf8");
const frac = (n: number) => n - Math.floor(n);

// Regression guard for the CI render nondeterminism (debug session neon-render-nondeterminism):
// partially covered or group-opacity grid pixels were rounded differently by the two swangle tabs.
describe("neon background grid is render-deterministic by construction", () => {
  const frames = [0, 1, 2, 7, 15, 149, 150, 151, 1000, 1495];

  it("every line sits on a pixel centre on every frame (whole-pixel drift)", () => {
    for (const f of frames) {
      for (const s of gridStrokes(f)) expect(frac(s.kind === "v" ? s.x : s.y)).toBe(0.5);
    }
  });

  it("the grid still drifts upwards over time", () => {
    const firstH = (f: number) => gridStrokes(f).find((s) => s.kind === "h")!;
    const ys = frames.slice(0, 6).map((f) => (firstH(f) as { y: number }).y);
    expect(new Set(ys).size).toBeGreaterThan(1);
    expect((firstH(10) as { y: number }).y).toBe(0.5 - Math.round(10 * NEON.grid.driftPerFrame));
  });

  it("a vertical grid line runs through the content centre (x 510)", () => {
    expect(CONTENT_CX).toBe(510);
    expect(gridStrokes(0).some((g) => g.kind === "v" && g.x === 510.5)).toBe(true);
  });

  it("vertical spans tile 0..H with no gap and fade from band to full opacity", () => {
    const col = gridStrokes(0).filter((s) => s.kind === "v" && s.x === CONTENT_CX + 0.5) as { y0: number; y1: number; alpha: number }[];
    expect(col[0]!.y0).toBe(0);
    expect(col.at(-1)!.y1).toBe(FRAME.height);
    for (let i = 1; i < col.length; i++) expect(col[i]!.y0).toBe(col[i - 1]!.y1);
    expect(col[0]!.alpha).toBeCloseTo(NEON.grid.captionBandOpacity, 10);
    expect(col.at(-1)!.alpha).toBeCloseTo(NEON.grid.opacity, 10);
    const ramp = col.filter((s) => s.y0 >= FADE[0] && s.y1 <= FADE[1]).map((s) => s.alpha);
    for (let i = 1; i < ramp.length; i++) expect(ramp[i]!).toBeGreaterThan(ramp[i - 1]!);
  });

  it("alpha already includes the grid opacity (no group opacity layer)", () => {
    for (const s of gridStrokes(42)) expect(s.alpha).toBeLessThanOrEqual(NEON.grid.opacity + 1e-12);
  });

  it("renders crisp, solid strokes: no gradient paint server and no svg group opacity", () => {
    expect(src).toContain('shapeRendering="crispEdges"');
    expect(src).not.toMatch(/url\(#/);
    expect(src).not.toMatch(/<linearGradient|<radialGradient/);
    expect(src).not.toMatch(/position: "absolute", opacity/);
  });
});
