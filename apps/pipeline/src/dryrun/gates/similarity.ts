import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";

// STUB: replaced by plan 02-11 (similarity against recent scripts). Always passes.
export function similarityGate(_ctx: DryRunContext): ScriptGate {
  return {
    name: "similarity",
    exitCode: 11,
    async check() {
      return { status: "pass", issues: [] };
    },
  };
}
