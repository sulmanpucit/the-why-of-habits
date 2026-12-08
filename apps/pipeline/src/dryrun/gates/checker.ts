import type { FactcheckLlm } from "@pe/core";
import { decideCheck, runChecker } from "@pe/content/factcheck/checker";
import type { VerifiedSource } from "@pe/content/factcheck/citations";
import { checkDenylist, loadDenylist, type Denylist } from "@pe/content/factcheck/denylist";
import { LlmUnusableError } from "@pe/content/llm";
import { FACTCHECK_MODEL, SCRIPT_MAX_ATTEMPTS } from "@pe/content/models";
import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";
import { log } from "../context";

/** One checker call per attempt; the whole array lands in factcheck.json. */
export interface CheckerAttempt {
  attempt: number;
  model: string;
  report: FactcheckLlm;
  status: "pass" | "rewrite" | "reject";
  issues: string[];
  /** Wording-only notes accepted on the final attempt (owner decision 2026-12-07). */
  accepted?: string[];
}

/**
 * Independent adversarial fact-check (FACT-01, R-1): FACTCHECK_MODEL reviews the script against
 * the sources the citations gate verified in this run. Runs last, after every deterministic gate,
 * and decideCheck lets policy override the model. Exit 10 on reject or exhaustion (FACT-05).
 */
export function checkerGate(ctx: DryRunContext): ScriptGate {
  let denylist: Denylist | undefined;
  return {
    name: "checker",
    exitCode: 10,
    expensive: true,
    async check({ attempt, llm }) {
      denylist ??= loadDenylist();
      const denyHits = checkDenylist(llm, ctx.topic, denylist);
      const verified = (ctx.gateData.verifiedSources as VerifiedSource[] | undefined) ?? [];
      let report: FactcheckLlm;
      try {
        report = await runChecker(ctx.deps.llm, llm, ctx.topic, verified, denyHits);
      } catch (err) {
        // A refusal or truncated review is not a pass: retry the attempt, fail closed on exhaustion.
        if (!(err instanceof LlmUnusableError)) throw err;
        log(ctx, `checker attempt ${attempt}: ${err.message}`);
        return { status: "rewrite", issues: [`checker: review unusable (${err.message}); keep claims plain and hedged`] };
      }
      const decision = decideCheck(llm, report, ctx.topic, denyHits, { final: attempt >= SCRIPT_MAX_ATTEMPTS });
      const runs = (Array.isArray(ctx.gateData.checker) ? ctx.gateData.checker : []) as CheckerAttempt[];
      runs.push({ attempt, model: FACTCHECK_MODEL, report, status: decision.status, issues: decision.issues, accepted: decision.accepted });
      if (decision.accepted?.length) log(ctx, `checker attempt ${attempt}: final attempt, accepted ${decision.accepted.length} wording note(s) for owner review`);
      ctx.gateData.checker = runs;
      log(ctx, `checker (${FACTCHECK_MODEL}) attempt ${attempt}: verdict ${report.verdict} -> ${decision.status}`);
      return { status: decision.status, issues: decision.issues };
    },
  };
}
