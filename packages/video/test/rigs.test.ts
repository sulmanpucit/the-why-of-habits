import { describe, expect, it } from "vitest";
import { CAMERA_RIGS, LAYOUTS } from "@pe/core";
import { defaultRig, rigPose } from "../src/scenes3d/rigs";

const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe("rigPose", () => {
  it("is deterministic", () => {
    for (const rig of CAMERA_RIGS) {
      expect(rigPose(rig, "center-hero", 0.37, { loop: false })).toEqual(rigPose(rig, "center-hero", 0.37, { loop: false }));
    }
  });

  it("keeps camera displacement <= 0.9 units over a scene", () => {
    for (const rig of CAMERA_RIGS) {
      for (const layout of LAYOUTS) {
        const a = rigPose(rig, layout, 0, { loop: false });
        const b = rigPose(rig, layout, 1, { loop: false });
        expect(dist(a.position, b.position)).toBeLessThanOrEqual(0.9);
      }
    }
  });

  it("orbit angle is <= 20 degrees", () => {
    const a = rigPose("orbit", "center-hero", 0, { loop: false });
    const b = rigPose("orbit", "center-hero", 1, { loop: false });
    const va = a.position.map((v, i) => v - a.target[i]!);
    const vb = b.position.map((v, i) => v - b.target[i]!);
    const ang = Math.atan2(vb[0]!, vb[2]!) - Math.atan2(va[0]!, va[2]!);
    expect(Math.abs(ang) * (180 / Math.PI)).toBeLessThanOrEqual(20);
    expect(Math.abs(ang)).toBeGreaterThan(0);
  });

  it("loop:true returns to the start pose for every rig and layout", () => {
    for (const rig of CAMERA_RIGS) {
      for (const layout of LAYOUTS) {
        const a = rigPose(rig, layout, 0, { loop: true });
        const b = rigPose(rig, layout, 1, { loop: true });
        expect(dist(a.position, b.position)).toBeLessThan(1e-9);
        expect(dist(a.target, b.target)).toBeLessThan(1e-9);
      }
    }
  });

  it("loop:true still moves mid-scene", () => {
    const a = rigPose("dolly-in", "center-hero", 0, { loop: true });
    const m = rigPose("dolly-in", "center-hero", 0.5, { loop: true });
    expect(dist(a.position, m.position)).toBeGreaterThan(0.5);
  });

  it("6 rigs give 6 distinct end poses", () => {
    const keys = new Set(
      CAMERA_RIGS.map((r) => JSON.stringify(rigPose(r, "center-hero", 1, { loop: false }).position.map((v) => v.toFixed(3)))),
    );
    expect(keys.size).toBe(6);
  });

  it("4 layouts give 4 distinct targets", () => {
    const keys = new Set(LAYOUTS.map((l) => JSON.stringify(rigPose("orbit", l, 0, { loop: false }).target)));
    expect(keys.size).toBe(4);
  });
});

describe("defaultRig", () => {
  it("is deterministic and never repeats consecutively", () => {
    for (const seed of ["a", "short45-v1", "chair-2026-12-02"]) {
      for (let i = 0; i < 30; i++) {
        expect(defaultRig(seed, i)).toBe(defaultRig(seed, i));
        expect(defaultRig(seed, i + 1)).not.toBe(defaultRig(seed, i));
      }
    }
  });
});
