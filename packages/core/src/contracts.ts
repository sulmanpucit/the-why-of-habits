import { z } from "zod";
import { VariationPlanSchema } from "./plan";

export type LlmPurpose = "script" | "factcheck";

export interface LlmClient {
  parse<T>(req: {
    purpose: LlmPurpose;
    model: string;
    system: string;
    user: string;
    schema: z.ZodType<T>;
    effort: "low" | "medium" | "high";
    maxTokens: number;
  }): Promise<T>;
}

const slug = z.string().regex(/^[a-z0-9-]+$/);

export const SourceSchema = z.object({
  authors: z.string(),
  year: z.number().int(),
  title: z.string(),
  venue: z.string(),
  doi: z.string().regex(/^10\.\d{4,9}\/\S+$/),
  url: z.string().regex(/^https:\/\/\S+$/),
  verified: z.boolean(),
});

export const TopicSchema = z.object({
  slug,
  order: z.number().int().min(1),
  series: z.string(),
  title: z.string().endsWith("?").max(99),
  hook: z.string(),
  concept: z.string(),
  conceptKey: slug,
  family: z.string().nullable(),
  mythCheck: z.boolean(),
  sources: z.array(SourceSchema).min(1),
  evidence: z.enum(["robust", "mixed", "speculative"]),
  visualIdea: z.string(),
  notes: z.string(),
  status: z.enum(["queued", "used", "rejected"]),
  rejectReason: z.string().optional(),
  usedAt: z.string().optional(),
  failedAttempts: z.number().int().min(0).optional(),
  lastFailure: z.object({ date: z.string(), reason: z.string() }).optional(),
});

export const TopicsFileSchema = z.object({ version: z.literal(1), topics: z.array(TopicSchema) });

export const HistoryRecordSchema = z.object({
  runId: z.string(),
  date: z.string(),
  slug: z.string(),
  conceptKey: z.string(),
  concept: z.string(),
  series: z.string(),
  family: z.string().nullable(),
  mode: z.enum(["dry", "published"]),
  cleared: z.boolean(),
  archetype: z.string(),
  hookPattern: z.string(),
  layout: z.string(),
  /** Legacy clay fields (pre-neon records). */
  palette: z.string().optional(),
  sceneTypes: z.array(z.string()).optional(),
  /** Neon beat types used, in order (plan 02-11 rotation window). */
  beatTypes: z.array(z.string()).default([]),
  /** Neon accent used (plan 02-11 rotation window). */
  accent: z.string().optional(),
  pacingBeats: z.number().int(),
  loop: z.boolean(),
  musicTrack: z.string(),
  voice: z.string(),
  provider: z.string(),
  fallbackFrom: z.string().optional(),
  scriptText: z.string(),
});

export const HistoryFileSchema = z.object({ version: z.literal(1), records: z.array(HistoryRecordSchema) });

export const RunRecordSchema = z.object({
  runId: z.string(),
  date: z.string(),
  slug: z.string(),
  title: z.string(),
  series: z.string(),
  mode: z.literal("dry"),
  offline: z.boolean(),
  record: z.boolean(),
  seed: z.string(),
  plan: VariationPlanSchema,
  attempts: z.number().int(),
  gateLog: z.array(
    z.object({
      attempt: z.number().int(),
      gate: z.string(),
      status: z.enum(["pass", "rewrite", "reject"]),
      issues: z.array(z.string()),
    }),
  ),
  voice: z.string(),
  provider: z.string(),
  model: z.string().optional(),
  fallbackFrom: z.string().optional(),
  fallbackReason: z.string().optional(),
  musicTrack: z.string(),
  exitCode: z.number().int(),
  cleared: z.boolean(),
  qaPassed: z.boolean(),
  stageMs: z.record(z.string(), z.number()),
  error: z.string().optional(),
});

export const QaReportSchema = z.object({
  passed: z.boolean(),
  checks: z.array(z.object({ id: z.string(), passed: z.boolean(), detail: z.string() })),
});

export const MusicTrackSchema = z.object({
  id: slug,
  file: z.string().regex(/^[a-z0-9-]+\.mp3$/),
  title: z.string(),
  artist: z.string(),
  sourceUrl: z.string().regex(/^https:\/\/\S+$/),
  license: z.literal("CC0-1.0"),
  proof: z.string(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  durationSec: z.number().positive(),
  mood: z.string(),
  blocked: z.boolean(),
  notes: z.string().optional(),
});

export const MusicManifestSchema = z.object({ version: z.literal(1), tracks: z.array(MusicTrackSchema) });

export type Source = z.infer<typeof SourceSchema>;
export type Topic = z.infer<typeof TopicSchema>;
export type TopicsFile = z.infer<typeof TopicsFileSchema>;
export type HistoryRecord = z.infer<typeof HistoryRecordSchema>;
export type HistoryFile = z.infer<typeof HistoryFileSchema>;
export type RunRecord = z.infer<typeof RunRecordSchema>;
export type QaReport = z.infer<typeof QaReportSchema>;
export type MusicTrack = z.infer<typeof MusicTrackSchema>;
export type MusicManifest = z.infer<typeof MusicManifestSchema>;
