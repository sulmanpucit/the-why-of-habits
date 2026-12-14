import type { ScriptLlm, Topic } from "@pe/core";
import { checkDenylist, loadDenylist, type Denylist } from "@pe/content/factcheck/denylist";
import { baseLintGate, denylistIssue, isSentenceLengthIssue, lintFact, lintFormat } from "@pe/content/lint";
import { SCRIPT_MAX_ATTEMPTS } from "@pe/content/models";
import type { GateResult, ScriptGate } from "@pe/content/scriptLoop";
import { log, type DryRunContext } from "../context";

/**
 * Hard reject for a denylisted myth stated as true (FACT-02, D-15). Returns null when nothing
 * rejects. A myth asserted is never rewritable, so this runs before any rewrite-level lint.
 * Exported for the LLM checker gate (plan 02-12).
 */
export function denylistRejectCheck(llm: ScriptLlm, topic: Topic, denylist: Denylist): GateResult | null {
  const rejects = checkDenylist(llm, topic, denylist).filter((h) => h.action === "reject");
  return rejects.length ? { status: "reject", issues: rejects.map(denylistIssue) } : null;
}

/**
 * Deterministic script lint, in order: (i) denylist hard reject, (ii) base lint (length, arc,
 * characters, spelling, care, beats), (iii) D-17 format (title opener, re-hook), (iv) fact lint
 * (hedging, banned, citation, care).
 * Issues from (ii) and (iii) form one rewrite result. Overrides the LLM checker.
 * Final attempt: when every remaining issue is a sentence-length issue, the gate passes and the
 * issues are recorded as accepted (ctx.gateData.lint, factcheck.json) for owner review, like the
 * checker's final-attempt accepted wording notes. Any other issue still rewrites, and citations +
 * checker still run after this gate, so serious fact issues still block.
 */
export function lintGate(ctx: DryRunContext): ScriptGate {
  let denylist: Denylist | undefined;
  return {
    name: "lint",
    exitCode: 10,
    async check(input) {
      denylist ??= loadDenylist();
      const hard = denylistRejectCheck(input.llm, ctx.topic, denylist);
      if (hard) return hard;
      const base = await baseLintGate.check(input);
      const issues = [...new Set([...base.issues, ...lintFormat(input.llm, ctx.topic), ...lintFact(input.llm, ctx.topic)])];
      if (issues.length && input.attempt >= SCRIPT_MAX_ATTEMPTS && issues.every(isSentenceLengthIssue)) {
        const data = { attempt: input.attempt, accepted: issues };
        ctx.gateData.lint = data;
        log(ctx, `lint attempt ${input.attempt}: final attempt, accepted ${issues.length} sentence-length note(s) for owner review`);
        return { status: "pass", issues: [], data };
      }
      return { status: issues.length ? "rewrite" : "pass", issues };
    },
  };
}
