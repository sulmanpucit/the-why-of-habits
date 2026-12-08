import type { Script, ScriptLlm } from "@pe/core";
import { LlmUnusableError } from "./llm";
import { SCRIPT_MAX_ATTEMPTS } from "./models";

export interface GateResult {
  status: "pass" | "rewrite" | "reject";
  issues: string[];
  data?: unknown;
}

export interface ScriptGate {
  name: string;
  exitCode: number;
  /** Costly gates (the LLM checker) are skipped once a cheaper gate has already failed. */
  expensive?: boolean;
  check(input: { attempt: number; llm: ScriptLlmLike; script: Script }): Promise<GateResult>;
}

/** The gate contract names the writer output `ScriptLlm`; the `llm` input is the structured script. */
export type ScriptLlmLike = ScriptLlm;

export interface GateLogEntry {
  attempt: number;
  gate: string;
  status: "pass" | "rewrite" | "reject";
  issues: string[];
}

export type ScriptLoopResult =
  | {
      ok: true;
      llm: ScriptLlm;
      script: Script;
      attempts: number;
      gateLog: GateLogEntry[];
      gateData: Record<string, unknown>;
    }
  | {
      ok: false;
      exitCode: number;
      reason: "reject" | "exhausted";
      gate: string;
      attempts: number;
      gateLog: GateLogEntry[];
      lastLlm?: ScriptLlm;
    };

/** Exit code used when the LLM itself is unusable (refusal, max_tokens, null output). */
const LLM_EXIT_CODE = 14;

export async function runScriptLoop(opts: {
  generate: (feedback: string[], attempt: number, previous?: ScriptLlm) => Promise<ScriptLlm>;
  toScript: (llm: ScriptLlm) => Script;
  gates: ScriptGate[];
  maxAttempts?: number;
  log?: (m: string) => void;
}): Promise<ScriptLoopResult> {
  const maxAttempts = opts.maxAttempts ?? SCRIPT_MAX_ATTEMPTS;
  const log = opts.log ?? (() => {});
  const gateLog: GateLogEntry[] = [];
  let feedback: string[] = [];
  let lastLlm: ScriptLlm | undefined;
  let lastGate = "llm";
  let lastExit = LLM_EXIT_CODE;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let llm: ScriptLlm;
    try {
      // The draft that drew this feedback, so a rewrite revises it instead of starting over.
      llm = await opts.generate(feedback, attempt, lastLlm);
    } catch (err) {
      if (!(err instanceof LlmUnusableError)) throw err;
      const issues = [err.message];
      gateLog.push({ attempt, gate: "llm", status: "rewrite", issues });
      log(`attempt ${attempt}: llm unusable: ${err.message}`);
      feedback = [`[llm] ${err.message}`];
      lastGate = "llm";
      lastExit = LLM_EXIT_CODE;
      continue;
    }
    lastLlm = llm;
    let script: Script;
    try {
      script = opts.toScript(llm);
    } catch (first) {
      // One in-attempt repair for a mapping slip (e.g. one visual short): it does not use up an attempt.
      const repairIssues = [`[map] mapping: ${first instanceof Error ? first.message : String(first)}`];
      gateLog.push({ attempt, gate: "map-repair", status: "rewrite", issues: repairIssues.map((i) => i.slice(6)) });
      log(`attempt ${attempt}: mapping slip, one repair call`);
      try {
        llm = await opts.generate(repairIssues, attempt, llm);
        lastLlm = llm;
      } catch (err) {
        if (!(err instanceof LlmUnusableError)) throw err;
      }
    }
    try {
      script = opts.toScript(llm);
    } catch (err) {
      const issues = [`mapping: ${err instanceof Error ? err.message : String(err)}`];
      gateLog.push({ attempt, gate: "map", status: "rewrite", issues });
      feedback = issues.map((i) => `[map] ${i}`);
      lastGate = "map";
      lastExit = 10;
      continue;
    }

    const gateData: Record<string, unknown> = {};
    let failed = false;
    for (const gate of opts.gates) {
      // After a failure, keep running the cheap deterministic gates so one rewrite can fix every
      // mechanical issue at once; expensive gates (the LLM checker) only run on a clean script.
      if (failed && gate.expensive) break;
      const res = await gate.check({ attempt, llm, script });
      gateLog.push({ attempt, gate: gate.name, status: res.status, issues: res.issues });
      if (res.data !== undefined) gateData[gate.name] = res.data;
      if (res.status === "pass") continue;
      log(`attempt ${attempt}: gate ${gate.name} -> ${res.status}`);
      if (res.status === "reject") {
        return { ok: false, exitCode: gate.exitCode, reason: "reject", gate: gate.name, attempts: attempt, gateLog, lastLlm: llm };
      }
      const issues = res.issues.map((i) => `[${gate.name}] ${i}`);
      feedback = failed ? [...feedback, ...issues] : issues;
      if (!failed) {
        lastGate = gate.name;
        lastExit = gate.exitCode;
      }
      failed = true;
    }
    if (!failed) return { ok: true, llm, script, attempts: attempt, gateLog, gateData };
  }
  return { ok: false, exitCode: lastExit, reason: "exhausted", gate: lastGate, attempts: maxAttempts, gateLog, lastLlm };
}
