/** Clay 3D quality switch (R-3). Plan 02-07 flips ACTIVE_CLAY_QUALITY to "lean" only if the CI runner gate fails. */
export const CLAY_QUALITY = {
  full: { shadowMapSize: 1024, shadowType: "vsm", segments: 32, blurSamples: 16 },
  lean: { shadowMapSize: 512, shadowType: "pcf", segments: 16, blurSamples: 8 },
} as const;

export const ACTIVE_CLAY_QUALITY: keyof typeof CLAY_QUALITY = "full";
