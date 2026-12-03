import { baseLintGate } from "@pe/content/lint";
import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";

/** Base lint (length, arc, characters, spelling, care). Plan 02-09 extends it. */
export function lintGate(_ctx: DryRunContext): ScriptGate {
  return { name: "lint", exitCode: 10, check: (input) => baseLintGate.check(input) };
}
