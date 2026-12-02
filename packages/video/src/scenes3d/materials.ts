import { useMemo } from "react";
import * as THREE from "three";

/** Soft clay: fully rough, non-metal, no environment map (no network fetch, deterministic). */
export function useClayMaterial(color: string): THREE.MeshStandardMaterial {
  return useMemo(
    () => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, envMapIntensity: 0 }),
    [color],
  );
}

/** Glowing screen/lamp material. Intensity is passed in from a frame-driven value. */
export function useEmissiveMaterial(color: string, intensity: number): THREE.MeshStandardMaterial {
  return useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: intensity,
        roughness: 0.6,
        metalness: 0,
        envMapIntensity: 0,
      }),
    [color, intensity],
  );
}
