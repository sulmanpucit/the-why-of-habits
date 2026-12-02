import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ACTIVE_CLAY_QUALITY, CLAY_QUALITY } from "@pe/core";
import { useClayMaterial } from "./materials";

const SEG = () => CLAY_QUALITY[ACTIVE_CLAY_QUALITY].segments;

type V3 = [number, number, number];
export type PrimProps = {
  position?: V3;
  rotation?: V3;
  scale?: V3;
  color: string;
  /** Optional pre-built material (e.g. emissive); overrides color. */
  material?: THREE.Material;
};

const Mesh: React.FC<PrimProps & { geometry: THREE.BufferGeometry; receive?: boolean }> = ({
  geometry,
  position,
  rotation,
  scale,
  color,
  material,
  receive,
}) => {
  const clay = useClayMaterial(color);
  return (
    <mesh
      geometry={geometry}
      material={material ?? clay}
      position={position}
      rotation={rotation}
      scale={scale}
      castShadow
      receiveShadow={receive ?? true}
    />
  );
};

export const RoundBox: React.FC<PrimProps & { size: V3; radius?: number }> = ({ size, radius = 0.04, ...rest }) => {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(size[0], size[1], size[2], Math.max(2, Math.round(SEG() / 8)), radius),
    [size[0], size[1], size[2], radius],
  );
  return <Mesh geometry={geometry} {...rest} />;
};

export const Cyl: React.FC<PrimProps & { radius: number; height: number; radiusTop?: number }> = ({
  radius,
  height,
  radiusTop,
  ...rest
}) => {
  const geometry = useMemo(
    () => new THREE.CylinderGeometry(radiusTop ?? radius, radius, height, SEG()),
    [radius, height, radiusTop],
  );
  return <Mesh geometry={geometry} {...rest} />;
};

export const Capsule: React.FC<PrimProps & { radius: number; length: number }> = ({ radius, length, ...rest }) => {
  const geometry = useMemo(
    () => new THREE.CapsuleGeometry(radius, length, Math.max(4, SEG() / 4), SEG()),
    [radius, length],
  );
  return <Mesh geometry={geometry} {...rest} />;
};

export const Ball: React.FC<PrimProps & { radius: number }> = ({ radius, ...rest }) => {
  const geometry = useMemo(() => new THREE.SphereGeometry(radius, SEG(), SEG()), [radius]);
  return <Mesh geometry={geometry} {...rest} />;
};

export const Ring: React.FC<PrimProps & { radius: number; tube: number }> = ({ radius, tube, ...rest }) => {
  const geometry = useMemo(() => new THREE.TorusGeometry(radius, tube, SEG() / 2, SEG() * 2), [radius, tube]);
  return <Mesh geometry={geometry} {...rest} />;
};

export const Floor: React.FC<{ color: string }> = ({ color }) => {
  const geometry = useMemo(() => new THREE.PlaneGeometry(60, 60), []);
  return (
    <Mesh geometry={geometry} color={color} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receive />
  );
};
