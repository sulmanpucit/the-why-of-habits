/** Pure pose data for the faceless pill figure. Angles in radians, "forward" is local +z. */
export type Pose = {
  /** Forward lean of the torso about the hip. */
  torsoLean: number;
  /** Sideways head tilt. */
  headTilt: number;
  /** [shoulder swing forward/up, elbow bend] */
  armL: [number, number];
  armR: [number, number];
  /** [hip swing forward, knee bend] */
  legL: [number, number];
  legR: [number, number];
  /** Hip joint height above the ground. */
  hipY: number;
  x: number;
  z: number;
  rotY: number;
};

const base: Pose = {
  torsoLean: 0,
  headTilt: 0,
  armL: [0.1, 0.1],
  armR: [0.1, 0.1],
  legL: [0, 0],
  legR: [0, 0],
  hipY: 0.86,
  x: 0,
  z: 0,
  rotY: 0,
};

const p = (o: Partial<Pose>): Pose => ({ ...base, ...o });

export const POSES = {
  stand: p({}),
  sit: p({ hipY: 0.52, legL: [1.5, 1.5], legR: [1.5, 1.5], armL: [0.5, 1.0], armR: [0.5, 1.0] }),
  push: p({ torsoLean: 0.32, armL: [1.35, 0.15], armR: [1.35, 0.15], legL: [0.25, 0.1], legR: [-0.2, 0.2] }),
  reach: p({ torsoLean: 0.15, armR: [2.1, 0.2], armL: [0.2, 0.2] }),
  wave: p({ armR: [2.8, 0.7], headTilt: 0.1 }),
  lean: p({ torsoLean: 0.35, headTilt: -0.15, armL: [0.3, 0.3], armR: [0.3, 0.3] }),
  phoneHold: p({
    hipY: 0.52,
    legL: [1.5, 1.5],
    legR: [1.5, 1.5],
    torsoLean: 0.18,
    headTilt: 0.28,
    armL: [0.5, 1.0],
    armR: [1.1, 1.8],
  }),
  walk1: p({ legL: [0.5, 0.1], legR: [-0.45, 0.5], armL: [-0.5, 0.2], armR: [0.5, 0.3] }),
  walk2: p({ legL: [-0.45, 0.5], legR: [0.5, 0.1], armL: [0.5, 0.3], armR: [-0.5, 0.2] }),
} as const satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smoothstep ramp of u over [a,b], clamped to [0,1]. Pure helper for set timelines. */
export function ramp(u: number, a: number, b: number): number {
  const x = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
];

export function blendPose(a: Pose, b: Pose, t: number): Pose {
  return {
    torsoLean: lerp(a.torsoLean, b.torsoLean, t),
    headTilt: lerp(a.headTilt, b.headTilt, t),
    armL: lerp2(a.armL, b.armL, t),
    armR: lerp2(a.armR, b.armR, t),
    legL: lerp2(a.legL, b.legL, t),
    legR: lerp2(a.legR, b.legR, t),
    hipY: lerp(a.hipY, b.hipY, t),
    x: lerp(a.x, b.x, t),
    z: lerp(a.z, b.z, t),
    rotY: lerp(a.rotY, b.rotY, t),
  };
}
