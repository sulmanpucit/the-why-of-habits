import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";
import { checkerGate } from "./checker";
import { citationsGate } from "./citations";
import { lintGate } from "./lint";
import { similarityGate } from "./similarity";
import { variationGate } from "./variation";

/** Cheap deterministic gates first, network and LLM gates last. */
export function buildGates(ctx: DryRunContext): ScriptGate[] {
  return [lintGate(ctx), variationGate(ctx), similarityGate(ctx), citationsGate(ctx), checkerGate(ctx)];
}
