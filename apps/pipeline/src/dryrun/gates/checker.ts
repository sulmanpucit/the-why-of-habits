import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";

// STUB: replaced by plan 02-12 (independent LLM fact-check). Always passes.
export function checkerGate(_ctx: DryRunContext): ScriptGate {
  return {
    name: "checker",
    exitCode: 10,
    async check() {
      return { status: "pass", issues: [] };
    },
  };
}
