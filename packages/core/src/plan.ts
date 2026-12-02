import { z } from "zod";
import { BRAND } from "./tokens";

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
export const HOOK_PATTERNS = ["contradiction", "question", "scenario", "nobody-tells-you", "number", "confession"] as const;
export const LAYOUTS = ["center-hero", "left-third", "right-third", "high-angle"] as const;
export const CAMERA_RIGS = ["orbit", "dolly-in", "dolly-out", "crane-down", "truck-left", "truck-right"] as const;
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

export const VariationPlanSchema = z.object({
  seed: z.string(),
  archetype: z.enum(ARCHETYPES),
  hookPattern: z.enum(HOOK_PATTERNS),
  layout: z.enum(LAYOUTS),
  palette: z.enum(PALETTE_IDS),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  pacing: z.object({
    beats: z.number().int().min(5).max(7),
    tailMs: z.number().int().min(0).max(1200),
  }),
  loop: z.boolean(),
  sceneShortlist: z.array(z.enum(SCENE_TYPES)).length(6),
  /** A music track id or the sentinel "generated". */
  musicTrack: z.string(),
});
export type VariationPlan = z.infer<typeof VariationPlanSchema>;

export const DEFAULT_PLAN: VariationPlan = {
  seed: "default",
  archetype: "scenario-mechanism-reframe",
  hookPattern: "question",
  layout: "center-hero",
  palette: "dark-moody",
  accent: BRAND.accent,
  pacing: { beats: 6, tailMs: 600 },
  loop: false,
  sceneShortlist: SCENE_TYPES.slice(0, 6) as unknown as VariationPlan["sceneShortlist"],
  musicTrack: "generated",
};
