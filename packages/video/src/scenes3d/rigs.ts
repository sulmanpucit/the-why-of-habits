import { CAMERA_RIGS, type CameraRig, type Layout } from "@pe/core";

export type Vec3 = [number, number, number];
export type RigPoseResult = { position: Vec3; target: Vec3 };

const BASE_POSITION: Vec3 = [0, 2.3, 6.6];
const BASE_TARGET: Vec3 = [0, 1.0, 0];
const ORBIT_DEG = 7; // <= 20 deg and keeps displacement under 0.9 units at the camera radius
const DOLLY = 0.85;
const TRUCK = 0.7;
const CRANE = 0.6;

/** Layout framing: where the subject sits in the frame (camera and target shift together, keeping the view axis). */
function layoutBase(layout: Layout): RigPoseResult {
  switch (layout) {
    case "left-third":
      return { position: [1.1, 2.3, 6.6], target: [1.1, 1.0, 0] };
    case "right-third":
      return { position: [-1.1, 2.3, 6.6], target: [-1.1, 1.0, 0] };
    case "high-angle":
      return { position: [0, 4.6, 5.6], target: [0, 0.9, 0] };
    case "center-hero":
    default:
      return { position: [...BASE_POSITION], target: [...BASE_TARGET] };
  }
}

/**
 * Pure camera pose for a rig at progress t in [0,1] (callers pass an eased t).
 * loop:true uses sin(pi t) so pose(1) == pose(0) (VAR-05 visual loop).
 */
export function rigPose(rig: CameraRig, layout: Layout, t: number, opts: { loop: boolean }): RigPoseResult {
  const base = layoutBase(layout);
  const p = opts.loop ? Math.sin(Math.PI * t) : t;
  const pos: Vec3 = [...base.position];
  const tgt: Vec3 = [...base.target];
  const dx = pos[0] - tgt[0];
  const dy = pos[1] - tgt[1];
  const dz = pos[2] - tgt[2];
  const len = Math.hypot(dx, dy, dz);
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  switch (rig) {
    case "orbit": {
      const a = ((ORBIT_DEG * Math.PI) / 180) * p;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos[0] = tgt[0] + dx * c + dz * s;
      pos[2] = tgt[2] - dx * s + dz * c;
      break;
    }
    case "dolly-in":
      pos[0] -= ux * DOLLY * p;
      pos[1] -= uy * DOLLY * p;
      pos[2] -= uz * DOLLY * p;
      break;
    case "dolly-out":
      pos[0] += ux * DOLLY * p;
      pos[1] += uy * DOLLY * p;
      pos[2] += uz * DOLLY * p;
      break;
    case "crane-down":
      pos[1] += CRANE * (1 - p);
      break;
    case "truck-left":
      pos[0] -= TRUCK * p;
      tgt[0] -= TRUCK * p;
      break;
    case "truck-right":
      pos[0] += TRUCK * p;
      tgt[0] += TRUCK * p;
      break;
  }
  return { position: pos, target: tgt };
}

/** FNV-1a 32-bit hash (pure). */
export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Seeded rig for scene `index`; never equals the rig of index-1. */
export function defaultRig(seed: string, index: number): CameraRig {
  const n = CAMERA_RIGS.length;
  let prev = -1;
  let cur = 0;
  for (let i = 0; i <= index; i++) {
    cur = fnv1a(`${seed}:${i}`) % n;
    if (cur === prev) cur = (cur + 1) % n;
    prev = cur;
  }
  return CAMERA_RIGS[cur]!;
}
