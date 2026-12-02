import { z } from "zod";
import { ICON_NAMES } from "./tokens";
import { BEAT_ROLES, CAMERA_RIGS, LAYOUTS, PALETTE_IDS, SCENE_TYPES } from "./plan";

export const WordTimingSchema = z.object({
  text: z.string(),
  startMs: z.number(),
  endMs: z.number(),
});

/** words.json written by a TtsProvider. */
export const WordsFileSchema = z.object({
  provider: z.string(),
  voice: z.string(),
  rate: z.string(),
  model: z.string().optional(),
  fallbackFrom: z.string().optional(),
  fallbackReason: z.string().optional(),
  words: z.array(WordTimingSchema).min(1),
});

/** Primary TTS settings (2026-12-02: ElevenLabs Brian eleven-v3 via fal.ai). */
export const TtsConfigSchema = z.object({
  provider: z.enum(["elevenlabs-fal", "edge"]).default("elevenlabs-fal"),
  voice: z.string().default("Brian"),
  model: z.string().default("fal-ai/elevenlabs/tts/eleven-v3"),
  stability: z.number().min(0).max(1).default(0.5),
});

/** Optional per-scene overlay callout (gold count-up or label pill). Text is length-capped (T-miv-01). */
export const CalloutSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("count"),
    value: z.number().nonnegative(),
    decimals: z.number().int().min(0).max(2).optional(),
    prefix: z.string().max(3).optional(),
    suffix: z.string().max(4).optional(),
    label: z.string().min(1).max(32).optional(),
  }),
  z.object({
    kind: z.literal("pill"),
    text: z.string().min(1).max(28),
    icon: z.enum(ICON_NAMES).optional(),
  }),
]);

export const SceneSchema = z.object({
  id: z.string(),
  narration: z.string(),
  icon: z.enum(ICON_NAMES),
  callout: CalloutSchema.optional(),
  sceneType: z.enum(SCENE_TYPES).optional(),
  role: z.enum(BEAT_ROLES).optional(),
});

export const ScriptSchema = z
  .object({
  id: z.string(),
  title: z.string(),
  /** edge-tts fallback voice (used when FAL_KEY is missing or fal fails). */
  voice: z.string().default("en-GB-RyanNeural"),
  /** edge-tts fallback rate. */
  rate: z
    .string()
    .regex(/^[+-]\d{1,2}%$/)
    .default("+12%"),
  tts: TtsConfigSchema.prefault({}),
  seed: z.string(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  scenes: z.array(SceneSchema).min(1),
  palette: z.enum(PALETTE_IDS).optional(),
  layout: z.enum(LAYOUTS).optional(),
  loop: z.boolean().optional(),
  tailMs: z.number().int().min(0).max(1200).optional(),
  })
  .superRefine((script, ctx) => {
    if (script.scenes[0]?.callout) {
      ctx.addIssue({
        code: "custom",
        path: ["scenes", 0, "callout"],
        message: "scene 0 cannot have a callout: hook title occupies the callout band",
      });
    }
  });

export const CaptionSchema = z.object({
  text: z.string(),
  startMs: z.number(),
  endMs: z.number(),
  timestampMs: z.number().nullable(),
  confidence: z.number().nullable(),
});

export const CaptionPageSchema = z.object({
  text: z.string(),
  startMs: z.number(),
  durationMs: z.number(),
  fontSize: z.number(),
  tokens: z.array(z.object({ text: z.string(), fromMs: z.number(), toMs: z.number() })),
});

export const VideoPropsSchema = z.object({
  seed: z.string(),
  accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  fps: z.literal(30),
  tailMs: z.number(),
  audioFile: z.string(),
  audioDurationMs: z.number(),
  title: z.string(),
  scenes: z.array(
    z.object({
      id: z.string(),
      icon: z.string(),
      startMs: z.number(),
      endMs: z.number(),
      callout: CalloutSchema.optional(),
      sceneType: z.enum(SCENE_TYPES).optional(),
      rig: z.enum(CAMERA_RIGS).optional(),
    }),
  ),
  palette: z.enum(PALETTE_IDS).optional(),
  layout: z.enum(LAYOUTS).optional(),
  loop: z.boolean().optional(),
  captions: z.array(CaptionSchema),
  captionPages: z.array(CaptionPageSchema),
});

export type Callout = z.infer<typeof CalloutSchema>;
export type Script = z.infer<typeof ScriptSchema>;
export type TtsConfig = z.infer<typeof TtsConfigSchema>;
export type WordTiming = z.infer<typeof WordTimingSchema>;
export type Caption = z.infer<typeof CaptionSchema>;
export type VideoProps = z.infer<typeof VideoPropsSchema>;
