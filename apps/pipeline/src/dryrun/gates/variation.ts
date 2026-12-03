import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";

// STUB: replaced by plan 02-11 (visible variation against recent videos). Always passes.
export function variationGate(_ctx: DryRunContext): ScriptGate {
  return {
    name: "variation",
    exitCode: 11,
    async check() {
      return { status: "pass", issues: [] };
    },
  };
}
