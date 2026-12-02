import { z } from "zod";
import { ICON_NAMES } from "./tokens";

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
  words: z.array(WordTimingSchema).min(1),
});

export const SceneSchema = z.object({
  id: z.string(),
  narration: z.string(),
  icon: z.enum(ICON_NAMES),
});

export const ScriptSchema = z.object({
  id: z.string(),
  title: z.string(),
  voice: z.string().default("en-GB-RyanNeural"),
  rate: z
    .string()
    .regex(/^[+-]\d{1,2}%$/)
    .default("+12%"),
  seed: z.string(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  scenes: z.array(SceneSchema).min(1),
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
    }),
  ),
  captions: z.array(CaptionSchema),
  captionPages: z.array(CaptionPageSchema),
});

export type Script = z.infer<typeof ScriptSchema>;
export type WordTiming = z.infer<typeof WordTimingSchema>;
export type Caption = z.infer<typeof CaptionSchema>;
export type VideoProps = z.infer<typeof VideoPropsSchema>;
