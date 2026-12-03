import type { ScriptGate } from "@pe/content/scriptLoop";
import { SIMILARITY_THRESHOLDS, beatSequenceReport, similarityReport } from "@pe/content/similarity";
import type { DryRunContext } from "../context";
import { scriptBeatTypes } from "./variation";

/**
 * Sameness check against the last 30 recorded scripts (VAR-04, Pitfall 1): narration n-grams,
 * sentence openers, hook prefix, verbatim runs and the beat-type sequence. Rewrite on any issue,
 * exit 11 when the loop is exhausted.
 */
export function similarityGate(ctx: DryRunContext): ScriptGate {
  return {
    name: "similarity",
    exitCode: 11,
    async check({ llm, script }) {
      const recent = ctx.history.slice(-SIMILARITY_THRESHOLDS.window);
      const text = llm.beats.map((b) => b.narration.trim()).join(" ");
      const narration = similarityReport(
        text,
        recent.map((r) => ({ runId: r.runId, scriptText: r.scriptText })),
      );
      const beats = beatSequenceReport(
        scriptBeatTypes(script),
        recent.map((r) => ({ runId: r.runId, beatTypes: r.beatTypes })),
      );
      const issues = [...narration.issues, ...beats.issues];
      const data = { narration, beats };
      ctx.gateData.similarity = data;
      return { status: issues.length ? "rewrite" : "pass", issues, data };
    },
  };
}
