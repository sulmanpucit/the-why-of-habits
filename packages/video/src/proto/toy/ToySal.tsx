/**
 * Low-poly toy version of the owner, built entirely from specs/sal.json. Minimal face like the
 * reference reel: bead eyes, thick brows, a tiny mouth that is a line at rest and a small oval when
 * talking. Everything moves through ToyPose, a plain object computed per frame by direct.ts.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import spec from "./specs/sal.json";
import { blob, facet, jit, mat, paintFaces } from "./geo";

export type SalSpec = typeof spec;

/** arm: shoulder pitch (forward -), shoulder roll (out +), elbow bend (forward -), wrist */
export interface ArmPose {
  pitch: number;
  roll: number;
  yaw: number;
  elbow: number;
}

export interface ToyPose {
  /** 0 closed line .. 1 open oval */
  mouth: number;
  blink: number;
  /** -1..1 brows down/up */
  brow: number;
  /** head rotation (radians) */
  yaw: number;
  pitch: number;
  roll: number;
  /** -1..1 eye direction */
  gazeX: number;
  gazeY: number;
  /** torso lean forward (radians) and turn */
  lean: number;
  turn: number;
  /** 0..1 breathing phase */
  breath: number;
  armL: ArmPose;
  armR: ArmPose;
}

/** forearms resting on the desk, hands loosely together */
export const DESK_ARMS: { l: ArmPose; r: ArmPose } = {
  l: { pitch: -0.5, roll: -0.12, yaw: 0.45, elbow: -1.1 },
  r: { pitch: -0.5, roll: 0.12, yaw: -0.45, elbow: -1.1 },
};

export const toyRest: ToyPose = {
  mouth: 0,
  blink: 0,
  brow: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  gazeX: 0,
  gazeY: 0,
  lean: 0.05,
  turn: 0,
  breath: 0,
  armL: DESK_ARMS.l,
  armR: DESK_ARMS.r,
};

const H = { w: spec.head.w / 2, h: spec.head.h / 2, d: spec.head.d / 2 };
const C = spec.caricature;

const taperAt = (yn: number) => (yn < 0 ? Math.pow(-yn, 1.4) : 0);

/** point and outward normal on the (deformed) head surface for head-normalised (xn, yn) */
function onHead(xn: number, yn: number, lift = 0): { p: THREE.Vector3; q: THREE.Quaternion } {
  const t = taperAt(yn);
  const kx = 1 - spec.head.jawTaper * t;
  const kz = 1 - spec.head.jawTaper * 0.5 * t;
  const ux = xn / kx;
  const uz = Math.sqrt(Math.max(0.02, 1 - ux * ux - yn * yn));
  const p = new THREE.Vector3(ux * kx * H.w, yn * H.h, uz * kz * H.d);
  const n = new THREE.Vector3(p.x / (H.w * H.w), p.y / (H.h * H.h), p.z / (H.d * H.d)).normalize();
  p.addScaledVector(n, lift);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  return { p, q };
}

function headGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, spec.head.detail);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = taperAt(y);
    x *= 1 - spec.head.jawTaper * t;
    z *= 1 - spec.head.jawTaper * 0.5 * t;
    if (y < -0.6 && z > 0) y -= spec.head.chinDrop * (z * 1.5);
    pos.setXYZ(i, x * H.w, y * H.h, z * H.d);
  }
  const f = facet(g);
  const skin = new THREE.Color(spec.skin.base);
  const stub = skin.clone().lerp(new THREE.Color(spec.stubble.color), spec.stubble.mix);
  const cheek = skin.clone().lerp(new THREE.Color(spec.skin.cheek), 0.28);
  return paintFaces(f, (c) => {
    const xn = c.x / H.w;
    const yn = c.y / H.h;
    const zn = c.z / H.d;
    const jaw = yn < spec.stubble.top - 0.12 * Math.abs(xn) && zn > -0.35;
    const side = Math.abs(xn) > 0.72 && yn < spec.stubble.sideburnTop && yn > -0.4 && zn > -0.25 && zn < 0.6;
    if (jaw || side) return stub;
    if (Math.abs(Math.abs(xn) - 0.52) < 0.16 && yn < -0.08 && yn > -0.32 && zn > 0.5) return cheek;
    return skin;
  });
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** one faceted shell: pulled inside the head below the hairline, lifted into a swept-up quiff above */
function hairGeometry(): THREE.BufferGeometry {
  const hs = spec.hair;
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const hl = z >= 0 ? hs.hairline.side + (hs.hairline.front - hs.hairline.side) * z - hs.hairline.temple * Math.abs(x) * z : hs.hairline.side + (hs.hairline.back - hs.hairline.side) * -z;
    const t = taperAt(y);
    x *= 1 - spec.head.jawTaper * t;
    z *= 1 - spec.head.jawTaper * 0.5 * t;
    if (y < hl) {
      const k = 0.9;
      x *= k;
      y *= k;
      z *= k;
    } else {
      // a raised, rounded dome (plateaus quickly above the hairline) with extra height at the front
      const up = smooth(hl, hl + hs.plateau, y);
      const front = Math.max(0, z);
      const v = 1 + (hs.volume - 1) * up;
      x *= v;
      z *= v;
      y = y * v + up * (hs.quiffLift + hs.frontBoost * smooth(0.1, 0.8, front) + hs.backLift * Math.max(0, -z)) * C * (1 - 0.55 * x * x);
      z += up * hs.quiffForward * front;
      // tufty facets: welded radial jitter on the upper hair
      const tj = 1 + jit(Math.round(pos.getX(i) * 997 + pos.getY(i) * 131 + pos.getZ(i) * 71)) * hs.tuft * up;
      x *= tj;
      y *= 1 + (tj - 1) * 0.6;
      z *= tj;
    }
    pos.setXYZ(i, x * H.w, y * H.h, z * H.d);
  }
  const f = facet(g);
  const a = new THREE.Color(hs.color);
  const b = new THREE.Color(hs.shade);
  let k = 0;
  return paintFaces(f, () => (jit(k++ * 7 + 3) > 0.35 ? b : a));
}

const Limb: React.FC<{ r: number; len: number; color: string }> = ({ r, len, color }) => {
  const g = useMemo(() => {
    const c = new THREE.CapsuleGeometry(r, len, 2, 7);
    c.translate(0, -len / 2, 0);
    return facet(c);
  }, [r, len]);
  return <mesh geometry={g} material={mat(color)} />;
};

const Arm: React.FC<{ side: 1 | -1; pose: ArmPose }> = ({ side, pose }) => {
  const a = spec.arm;
  const hand = useMemo(() => blob(1, side === 1 ? 7 : 9, 0.08), [side]);
  return (
    <group position={[side * (spec.body.shoulder - a.r * 0.7), 0.27, 0]} rotation={[pose.pitch, pose.yaw, pose.roll, "YXZ"]}>
      <Limb r={a.r} len={a.upper} color={spec.top.main} />
      <group position={[0, -a.upper, 0]} rotation={[pose.elbow, 0, 0]}>
        <Limb r={a.r * 0.92} len={a.fore} color={spec.top.main} />
        <mesh geometry={hand} material={mat(spec.skin.base)} position={[0, -a.fore - a.hand * 0.6, 0]} scale={[a.hand, a.hand * 1.15, a.hand * 0.8]} />
      </group>
    </group>
  );
};

export const ToySal: React.FC<{ pose?: ToyPose }> = ({ pose = toyRest }) => {
  const head = useMemo(headGeometry, []);
  const hair = useMemo(hairGeometry, []);
  const torso = useMemo(() => {
    const b = spec.body;
    const pts = [
      [0.001, -0.42],
      [b.chest, -0.42],
      [b.chest + 0.04, -0.1],
      [b.shoulder - 0.02, 0.16],
      [b.shoulder - 0.06, 0.28],
      [0.3, 0.37],
      [0.12, 0.41],
      [0.001, 0.41],
    ].map(([x, y]) => new THREE.Vector2(x!, y!));
    const g = new THREE.LatheGeometry(pts, 9);
    g.scale(1, 1, b.depth / b.shoulder);
    return facet(g);
  }, []);
  const ear = useMemo(() => blob(1, 3, 0.05), []);
  const nose = useMemo(() => blob(1, 5, 0.04), []);
  const mouthGeo = useMemo(() => new THREE.CircleGeometry(1, 16), []);
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(1, 12, 9), []);
  const browGeo = useMemo(() => facet(new THREE.BoxGeometry(1, 1, 1, 2, 1, 1)), []);

  const breathe = Math.sin(pose.breath * Math.PI * 2);
  const neckTop = 0.41 + spec.neck.h;
  const eyesClosed = Math.min(1, Math.max(0, pose.blink));
  const mouthH = spec.mouth.restH + (spec.mouth.openH - spec.mouth.restH) * Math.min(1, Math.max(0, pose.mouth));
  const mouthW = spec.mouth.w * (1 - 0.25 * Math.min(1, pose.mouth));

  const eye = (side: 1 | -1) => {
    const { p, q } = onHead(side * spec.eyes.x, spec.eyes.y, -spec.eyes.r * 0.35);
    const r = spec.eyes.r;
    const sy = Math.max(0.08, spec.eyes.squash * (1 - eyesClosed));
    return (
      <group key={side} position={p} quaternion={q}>
        <group position={[pose.gazeX * 0.006, pose.gazeY * 0.005, 0]}>
          <mesh geometry={eyeGeo} material={mat(spec.eyes.color, { rough: 0.25 })} scale={[r, r * sy, r * 0.7]} />
          {eyesClosed < 0.5 ? <mesh geometry={eyeGeo} material={mat("#ffffff", { emissive: "#ffffff", ei: 0.6 })} position={[r * 0.35, r * 0.35 * sy, r * 0.62]} scale={r * 0.22} /> : null}
        </group>
      </group>
    );
  };

  const brow = (side: 1 | -1) => {
    const b = spec.brows;
    const lift = pose.brow * 0.06;
    const { p, q } = onHead(side * b.x, b.y + lift, b.depth * 0.25);
    const tilt = ((side * -b.tilt - side * pose.brow * 4) * Math.PI) / 180;
    return (
      <group key={side} position={p} quaternion={q}>
        <mesh geometry={browGeo} material={mat(b.color)} rotation={[0, 0, tilt]} scale={[b.len, b.thick * C, b.depth]} />
      </group>
    );
  };

  const m = onHead(0, spec.mouth.y, 0.002);
  const n = onHead(0, spec.nose.y, 0);
  const nr = spec.nose.r * (1 + (C - 1) * 0.6);

  return (
    <group rotation={[pose.lean, pose.turn, 0]}>
      {/* torso, breathing */}
      <group scale={[1 + breathe * 0.006, 1 + breathe * 0.01, 1 + breathe * 0.008]}>
        <mesh geometry={torso} material={mat(spec.top.main)} />
        <mesh position={[0, 0.405, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat(spec.top.collar)}>
          <torusGeometry args={[spec.neck.r + 0.035, 0.026, 4, 10]} />
        </mesh>
      </group>
      <Arm side={-1} pose={pose.armL} />
      <Arm side={1} pose={pose.armR} />
      {/* neck */}
      <mesh position={[0, 0.41 + spec.neck.h / 2, 0]} material={mat(spec.skin.shade)}>
        <cylinderGeometry args={[spec.neck.r, spec.neck.r * 1.1, spec.neck.h + 0.04, 8]} />
      </mesh>
      {/* head, pivoting at the neck */}
      <group position={[0, neckTop + breathe * 0.004, 0]} rotation={[pose.pitch, pose.yaw, pose.roll, "YXZ"]}>
        <group position={[0, H.h * 0.86, 0.02]}>
          <mesh geometry={head} material={mat("#fff", { vc: true })} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={ear} material={mat(spec.skin.base)} position={[s * (H.w * 0.92 + spec.ears.out * 0.3), spec.ears.y * H.h, -0.01]} scale={[spec.ears.r * 0.5, spec.ears.r, spec.ears.r * 0.7]} />
          ))}
          <mesh geometry={nose} material={mat(spec.nose.color)} position={n.p.clone().addScaledVector(new THREE.Vector3(0, 0, 1), nr * 0.35)} scale={[nr, nr * 0.95, nr * spec.nose.len]} />
          {eye(-1)}
          {eye(1)}
          {brow(-1)}
          {brow(1)}
          <mesh geometry={mouthGeo} material={mat(spec.mouth.color, { rough: 0.6 })} position={m.p} quaternion={m.q} scale={[mouthW / 2, mouthH / 2, 1]} />
          {/* hair: one faceted shell with the quiff */}
          <mesh geometry={hair} material={mat("#fff", { vc: true })} />
        </group>
      </group>
    </group>
  );
};
