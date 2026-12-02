import { z } from "zod";
import { BEAT_ROLES, EVIDENCE_LABELS, SCENE_TYPES } from "./plan";
import { ICON_NAMES } from "./tokens";

// LLM-facing schemas: flat, every field required, enums for choices, sentinels instead of optional.

export const ScriptLlmSchema = z.object({
  beats: z.array(
    z.object({
      role: z.enum(BEAT_ROLES),
      narration: z.string(),
      scene_type: z.enum(SCENE_TYPES),
      icon: z.enum(ICON_NAMES),
      callout_kind: z.enum(["none", "count", "pill"]),
      callout_value: z.number(),
      callout_prefix: z.string(),
      callout_label: z.string(),
      callout_text: z.string(),
    }),
  ),
  claims: z.array(
    z.object({
      text: z.string(),
      beat_index: z.number().int(),
      /** -1 = uncited framing. */
      source_index: z.number().int(),
      evidence: z.enum(EVIDENCE_LABELS),
      hedge_phrase: z.string(),
    }),
  ),
  myth_stance: z.enum(["none", "debunks"]),
  hook_promise: z.string(),
  payoff_delivers: z.string(),
});

export const FactcheckLlmSchema = z.object({
  verdict: z.enum(["pass", "rewrite", "reject"]),
  myth_stance: z.enum(["none", "debunks", "asserts"]),
  hook_paid_off: z.boolean(),
  claims: z.array(
    z.object({
      claim_index: z.number().int(),
      supported: z.boolean(),
      label: z.enum(EVIDENCE_LABELS),
      justification: z.string(),
    }),
  ),
  issues: z.array(
    z.object({
      type: z.enum([
        "myth",
        "fabricated_source",
        "source_mismatch",
        "overclaim",
        "causal_leap",
        "medical",
        "advice",
        "hedging",
        "payoff",
        "spelling",
      ]),
      beat_index: z.number().int(),
      detail: z.string(),
      fix: z.string(),
    }),
  ),
});

export type ScriptLlm = z.infer<typeof ScriptLlmSchema>;
export type FactcheckLlm = z.infer<typeof FactcheckLlmSchema>;
