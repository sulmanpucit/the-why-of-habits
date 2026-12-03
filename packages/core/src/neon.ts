/**
 * Fixed neon palette, "Midnight Glow" (D-04 revised 2026-12-03): the spike 001 neon theme as data.
 * The palette no longer rotates; variation comes from beat-type mix, ordering and accent (D-03).
 * Pure data, no Node imports (bundled by Remotion).
 */
export const NEON = {
  ink: "#7FE7FF",
  accent: "#FF4FD8",
  accent2: "#B8FF5C",
  label: "#E8F7FF",
  fill: "rgba(127,231,255,0.10)",
  card: "rgba(127,231,255,0.06)",
  captionText: "#FFFFFF",
  captionDim: "#5D6894",
  captionGlow: "0 0 18px rgba(127,231,255,0.45)",
  glow: "drop-shadow(0 0 10px rgba(127,231,255,0.65))",
  /** Stroke width in the 1000-unit beat viewBox. */
  sw: 7,
  lucideSw: 1.2,
  /** Frames for a stroke to draw on. */
  drawFrames: 15,
  /** Starting scale of pops. */
  popFrom: 0.85,
  springDamping: 18,
  font: "Space Grotesk",
  fontWeights: [500, 700],
  /**
   * Radial gradient at 50% 55%: center -> mid (65%) -> edge (100%). captionBand is the gradient
   * colour at the caption band centre (y about 420); the Background (plan 02-15) must not be
   * brighter than it there.
   */
  bg: { center: "#1A2456", mid: "#0A0F24", edge: "#05081A", captionBand: "#0F1532" },
  grid: { color: "#7FE7FF", opacity: 0.18, captionBandOpacity: 0.08, step: 90, driftPerFrame: 0.6 },
} as const;

/** The only accents a VariationPlan may pick (D-03, D-04). */
export const NEON_ACCENTS = [NEON.accent, NEON.accent2] as const;
export type NeonAccent = (typeof NEON_ACCENTS)[number];

/** "lean" drops the CSS drop-shadow glow (runner-gate fallback, plan 02-16, mirroring R-3). */
export const NEON_QUALITY = ["full", "lean"] as const;
export type NeonQuality = (typeof NEON_QUALITY)[number];
/**
 * "full" again (debug session neon-render-nondeterminism). Plan 02-16 had switched to "lean" because
 * CI renders of neon45 differed (runs 47117863800 full, 47131351708 lean). The glow was not the
 * cause: the background grid was. Its half-pixel, gradient-painted, group-opacity lines rounded
 * +-1 level differently per render tab under swangle shared-memory capture. With the grid made
 * deterministic (Background.tsx), full-glow neon45 renders are framemd5-identical on the runner.
 */
export const ACTIVE_NEON_QUALITY: NeonQuality = "full";
