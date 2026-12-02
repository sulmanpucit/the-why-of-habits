import { findBritishSpellings } from "@pe/core";
import type { ScriptLlm } from "@pe/core";
import type { ScriptGate } from "./scriptLoop";

export const LINT_LIMITS = { minChars: 600, maxChars: 760, hardMaxChars: 880 } as const;

export const CARE_PATTERN =
  /\b(diagnos\w*|disorders?|ADHD|autis\w*|clinical depression|PTSD|OCD|bipolar|narcissis\w*|psychopath\w*|sociopath\w*|mental illness|therapy|therapist|you should|you need to|seek help|cure[sd]?|treatments?)\b/i;

const BAD_CHARS = /[\d\[\]<>]|\p{Extended_Pictographic}/u;

/** Returns human-readable issues; an empty array means the script lints clean. */
export function lintScriptBase(llm: ScriptLlm): string[] {
  const issues: string[] = [];
  const beats = llm.beats;
  const total = beats.map((b) => b.narration.trim()).join(" ").length;

  if (total < LINT_LIMITS.minChars || total > LINT_LIMITS.maxChars) {
    issues.push(`length: ${total} chars, target ${LINT_LIMITS.minChars}-${LINT_LIMITS.maxChars}`);
  }
  if (total > LINT_LIMITS.hardMaxChars) {
    issues.push(`reject-length: ${total} chars exceeds hard limit ${LINT_LIMITS.hardMaxChars}; cut the script substantially`);
  }

  const roles = beats.map((b) => b.role);
  if (roles[0] !== "hook") issues.push("arc: first beat must have role hook");
  if (roles[roles.length - 1] !== "payoff") issues.push("arc: last beat must have role payoff");
  const iHabit = roles.indexOf("habit");
  const iConcept = roles.indexOf("concept");
  if (iHabit < 0) issues.push("arc: missing habit beat");
  if (iConcept < 0) issues.push("arc: missing concept beat");
  if (iHabit >= 0 && iConcept >= 0 && iHabit > iConcept) issues.push("arc: habit must come before concept");
  if (roles.indexOf("hook") !== roles.lastIndexOf("hook") || roles.indexOf("payoff") !== roles.lastIndexOf("payoff")) {
    issues.push("arc: hook and payoff must each appear exactly once");
  }

  beats.forEach((b, i) => {
    if (BAD_CHARS.test(b.narration)) {
      issues.push(`chars: beat ${i} narration contains a digit, bracket, angle bracket or emoji; spell numbers out`);
    }
  });

  const brit = new Set<string>();
  const allText = beats.flatMap((b) => [b.narration, b.callout_label, b.callout_text]);
  for (const t of allText) for (const w of findBritishSpellings(t)) brit.add(w);
  if (brit.size > 0) issues.push(`spelling: use US spelling instead of ${[...brit].join(", ")}`);

  const care = new Set<string>();
  for (const t of allText) {
    const m = t.match(new RegExp(CARE_PATTERN.source, "gi"));
    for (const x of m ?? []) care.add(x.toLowerCase());
  }
  if (care.size > 0) {
    issues.push(`care: remove medical, diagnostic or advice wording (${[...care].join(", ")}); frame the behavior as normal`);
  }

  if (beats[0] && beats[0].callout_kind !== "none") issues.push("callout: beat 0 must not have a callout");
  return issues;
}

export const baseLintGate: ScriptGate = {
  name: "lint",
  exitCode: 10,
  async check({ llm }) {
    const issues = lintScriptBase(llm);
    return { status: issues.length ? "rewrite" : "pass", issues };
  },
};
