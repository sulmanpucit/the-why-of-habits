import { z } from "zod";
import { BEAT_TYPES } from "./beats";
import { NEON, NEON_ACCENTS } from "./neon";

/** @deprecated clay, superseded by neon beats (D-01 revised) */
export const SCENE_TYPES = [
  "table-chair",
  "phone-desk",
  "kitchen-counter",
  "door-threshold",
  "two-figures-bench",
  "crowd-field",
  "network-nodes",
  "lone-window",
  "path-loop",
  "pet-corner",
  "desk-laptop",
  "comparison-podium",
] as const;
export const ARCHETYPES = [
  "myth-flip",
  "because-reasons",
  "experiment-story",
  "scenario-mechanism-reframe",
  "countdown",
] as const;
/**
 * Twist-line patterns (VAR-03). Under D-17 the title question always opens the video, so the
 * pattern shapes sentence 2 only and "question" is not one of them.
 */
export const HOOK_PATTERNS = ["contradiction", "scenario", "nobody-tells-you", "number", "confession"] as const;
/** Neon transition grammar (plan 02-15): center-hero zoom-in, left-third slide from left, right-third slide from right, high-angle rise from below. */
export const LAYOUTS = ["center-hero", "left-third", "right-third", "high-angle"] as const;
/** @deprecated clay, superseded by neon beats (D-01 revised) */
export const CAMERA_RIGS = ["orbit", "dolly-in", "dolly-out", "crane-down", "truck-left", "truck-right"] as const;
/** @deprecated clay, superseded by neon beats (D-01 revised) */
export const PALETTE_IDS = ["warm-pastel", "dark-moody", "sage-cream", "dusk-blue"] as const;
export const EVIDENCE_LABELS = ["robust", "mixed", "single", "speculative"] as const;
export const BEAT_ROLES = ["hook", "habit", "concept", "evidence", "payoff"] as const;

export type SceneType = (typeof SCENE_TYPES)[number];
export type Archetype = (typeof ARCHETYPES)[number];
export type HookPattern = (typeof HOOK_PATTERNS)[number];
export type Layout = (typeof LAYOUTS)[number];
export type CameraRig = (typeof CAMERA_RIGS)[number];
export type PaletteId = (typeof PALETTE_IDS)[number];
export type EvidenceLabel = (typeof EVIDENCE_LABELS)[number];
export type BeatRole = (typeof BEAT_ROLES)[number];

export const VariationPlanSchema = z
  .object({
    seed: z.string(),
    archetype: z.enum(ARCHETYPES),
    hookPattern: z.enum(HOOK_PATTERNS),
    layout: z.enum(LAYOUTS),
    /** One of the fixed neon accents (D-04); the neon colours themselves never rotate. */
    accent: z.enum(NEON_ACCENTS),
    pacing: z.object({
      beats: z.number().int().min(5).max(7),
      tailMs: z.number().int().min(0).max(1200),
    }),
    /** Always true since D-17 (every video loops); kept boolean so older plan artifacts parse. */
    loop: z.boolean(),
    /** Beat types the writer may use this video (D-03). */
    beatShortlist: z.array(z.enum(BEAT_TYPES)).min(8).max(16),
    /** Type of the first visual of beat 0. */
    hookBeat: z.enum(BEAT_TYPES),
    /** A music track id or the sentinel "generated". */
    musicTrack: z.string(),
  })
  .superRefine((p, ctx) => {
    if (new Set(p.beatShortlist).size !== p.beatShortlist.length) {
      ctx.addIssue({ code: "custom", path: ["beatShortlist"], message: "beatShortlist must not repeat a beat type" });
    }
    if (!p.beatShortlist.includes(p.hookBeat)) {
      ctx.addIssue({ code: "custom", path: ["hookBeat"], message: "hookBeat must be one of beatShortlist" });
    }
  });
export type VariationPlan = z.infer<typeof VariationPlanSchema>;

export const DEFAULT_PLAN: VariationPlan = {
  seed: "default",
  archetype: "scenario-mechanism-reframe",
  hookPattern: "contradiction",
  layout: "center-hero",
  accent: NEON.accent,
  pacing: { beats: 6, tailMs: 0 },
  loop: true,
  beatShortlist: [...BEAT_TYPES],
  hookBeat: "object-action",
  musicTrack: "generated",
};
