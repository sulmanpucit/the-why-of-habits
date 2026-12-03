import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";

// STUB: replaced by plan 02-09 (Crossref verification of cited sources). Always passes.
export function citationsGate(_ctx: DryRunContext): ScriptGate {
  return {
    name: "citations",
    exitCode: 10,
    async check() {
      return { status: "pass", issues: [] };
    },
  };
}
