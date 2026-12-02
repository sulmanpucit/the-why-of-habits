import React from "react";
import { ACTIVE_CLAY_QUALITY, CLAY_QUALITY, type Palette } from "@pe/core";

/** Soft clay lighting: hemisphere fill plus one shadow-casting key light. Static (no per-frame motion). */
export const Lights: React.FC<{ palette: Palette }> = ({ palette }) => {
  const q = CLAY_QUALITY[ACTIVE_CLAY_QUALITY];
  return (
    <>
      <hemisphereLight args={[palette.sky, palette.ground, 0.9]} />
      <directionalLight
        position={[4, 6, 3]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[q.shadowMapSize, q.shadowMapSize]}
        shadow-radius={8}
        shadow-blurSamples={q.blurSamples}
        shadow-bias={-0.0005}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
      />
    </>
  );
};
