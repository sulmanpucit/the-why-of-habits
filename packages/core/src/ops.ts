import { z } from "zod";
import { HistoryRecordSchema } from "./contracts";

// Phase 3 persisted contracts (run manifest, publish ledger, ops state, record intents, ops results).

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const slug = z.string().regex(/^[a-z0-9-]+$/);
const iso = z.string().min(1);

export const RunManifestSchema = z.object({
  version: z.literal(1),
  date,
  mode: z.enum(["dry", "live"]),
  status: z.enum([
    "rendering",
    "rendered",
    "dry-complete",
    "exhausted",
    "failed",
    "scheduled",
    "verified-public",
    "expired",
    "approval-rejected",
  ]),
  renderRunId: z.string().regex(/^\d+$/).optional(),
  /** Run id of a later publish-only run (set by the publish preflight). */
  publishRunId: z.string().regex(/^\d+$/).optional(),
  artifactName: z.string().optional(),
  topicAttempts: z.array(
    z.object({ slug: z.string(), runId: z.string(), exitCode: z.number().int(), exitName: z.string() }),
  ),
  cleared: z.boolean(),
  clearedRunId: z.string().optional(),
  slug: z.string().optional(),
  voice: z.string().optional(),
  provider: z.string().optional(),
  usableTopics: z.number().int().optional(),
  updatedAt: iso,
});

export const LedgerEntrySchema = z.object({
  version: z.literal(1),
  date,
  slug,
  tag: z.string().regex(/^pe-\d{4}-\d{2}-\d{2}$/),
  slot: iso.optional(),
  state: z.enum(["attempting", "scheduled", "verified-public", "failed", "expired"]),
  attempts: z.array(
    z.object({
      at: iso,
      attemptNo: z.number().int(),
      outcome: z.enum(["started", "uploaded", "reconciled", "error"]),
      reason: z.string().optional(),
    }),
  ),
  videoId: z.string().optional(),
  publishAt: iso.optional(),
  assert: z.object({ ok: z.boolean(), reasons: z.array(z.string()) }).optional(),
  privacyStatus: z.string().optional(),
  oembedStatus: z.number().int().optional(),
  verifiedAt: iso.optional(),
});

export const OpsStateSchema = z.object({
  version: z.literal(1),
  tokenMintedAt: iso,
  reminderOpenedAt: iso.optional(),
});

export const RecordIntentSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("success"), slug, date, historyRecord: HistoryRecordSchema }),
  z.object({ kind: z.literal("failure"), slug, date, reason: z.string() }),
  z.object({ kind: z.literal("rejected"), slug, reason: z.string() }),
  z.object({ kind: z.literal("none") }),
]);

export const OpsResultSchema = z.object({
  job: z.enum(["preflight", "render", "publish", "verify", "sweep"]),
  date,
  exitCode: z.number().int(),
  exitName: z.string(),
  slug: z.string().optional(),
  reason: z.string().optional(),
});

export const UploadMetadataSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().refine((s) => Buffer.byteLength(s, "utf8") <= 5000, "description exceeds 5000 bytes"),
  hashtags: z
    .array(z.string())
    .refine((h) => h.map((t) => t.replace(/^#/, "")).join(",").length <= 500, "hashtags exceed 500 chars"),
});

export type RunManifest = z.infer<typeof RunManifestSchema>;
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;
export type OpsState = z.infer<typeof OpsStateSchema>;
export type RecordIntent = z.infer<typeof RecordIntentSchema>;
export type OpsResult = z.infer<typeof OpsResultSchema>;
export type UploadMetadata = z.infer<typeof UploadMetadataSchema>;
