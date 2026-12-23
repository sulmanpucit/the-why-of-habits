/**
 * Low-poly helpers for the toy characters: faceted (flat-shaded) geometry, per-face vertex colours
 * and a shared material cache. Pure and deterministic.
 */
import * as THREE from "three";

export type V3 = [number, number, number];

/** non-indexed copy with per-face normals, so flat shading shows clean facets */
export function facet(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  out.computeVertexNormals();
  return out;
}

/** paint each triangle with the colour returned for its centroid */
export function paintFaces(g: THREE.BufferGeometry, colorAt: (c: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(new THREE.Vector3(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)));
    c.multiplyScalar(1 / 3);
    const col = colorAt(c);
    for (let k = 0; k < 3; k++) colors.set([col.r, col.g, col.b], (i + k) * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/** deterministic per-index jitter in [-1,1] for subtle facet variation */
export const jit = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

const cache = new Map<string, THREE.Material>();

/** matte faceted material; `vc` uses vertex colours */
export function mat(color: string, opts: { vc?: boolean; emissive?: string; ei?: number; rough?: number; metal?: number } = {}): THREE.Material {
  const key = JSON.stringify([color, opts]);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: opts.vc ? "#ffffff" : color,
      vertexColors: !!opts.vc,
      flatShading: true,
      roughness: opts.rough ?? 0.82,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color("#000000"),
      emissiveIntensity: opts.ei ?? 1,
    });
    cache.set(key, m);
  }
  return m;
}

/** low-poly blob: icosahedron with slight deterministic vertex jitter */
export function blob(detail: number, seed: number, amt = 0.06): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  // shared vertices appear several times in non-indexed geometry; jitter by position hash so they stay welded
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const h = Math.round(x * 997 + y * 131 + z * 71 + seed * 13);
    const s = 1 + jit(h) * amt;
    p.setXYZ(i, x * s, y * s, z * s);
  }
  return facet(g);
}
