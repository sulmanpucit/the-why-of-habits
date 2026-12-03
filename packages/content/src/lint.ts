import { BEAT_LIMITS, countWords, findBritishSpellings, splitBeats } from "@pe/core";
import type { ScriptLlm } from "@pe/core";
import type { ScriptGate } from "./scriptLoop";

export const LINT_LIMITS = { minChars: 600, maxChars: 760, hardMaxChars: 880 } as const;

export const CARE_PATTERN =
  /\b(diagnos\w*|disorders?|ADHD|autis\w*|clinical depression|PTSD|OCD|bipolar|narcissis\w*|psychopath\w*|sociopath\w*|mental illness|therapy|therapist|you should|you need to|seek help|cure[sd]?|treatments?)\b/i;

const BAD_CHARS = /[\d\[\]<>]|\p{Extended_Pictographic}/u;

/** D-12: evidence is never labelled on screen. */
export const ON_SCREEN_EVIDENCE = /\b(prove[sn]?|proof|evidence|science says)\b/i;

const isSentinel = (t: string) => t.trim() === "" || t.trim() === "none";

/** Visual-unit and on-screen label rules (D-02, D-12, D-16, SCRIPT-04). Issues start with "beats:". */
export function lintBeats(llm: ScriptLlm): string[] {
  const issues: string[] = [];
  let prev: { type: string; where: string } | undefined;
  llm.beats.forEach((b, i) => {
    for (const u of splitBeats(b.narration)) {
      const n = countWords(u);
      if (n > BEAT_LIMITS.maxUnitWords) {
        issues.push(`beats: beat ${i} unit "${u}" has ${n} words (max ${BEAT_LIMITS.maxUnitWords}); split it into shorter sentences`);
      }
    }
    b.visuals.forEach((v, k) => {
      const where = `beat ${i} visual ${k}`;
      if (prev && prev.type === v.type) {
        issues.push(`beats: ${prev.where} and ${where} are both ${v.type}; never use the same type twice in a row`);
      }
      prev = { type: v.type, where };
      for (const t of [v.label, v.label2, ...v.ticks]) {
        if (isSentinel(t)) continue;
        const brit = findBritishSpellings(t);
        if (brit.length) issues.push(`beats: ${where} label "${t}" uses British spelling (${brit.join(", ")}); use US spelling`);
        const care = t.match(CARE_PATTERN);
        if (care) issues.push(`beats: ${where} label "${t}" has medical, diagnostic or advice wording (${care[0]})`);
        const ev = t.match(ON_SCREEN_EVIDENCE);
        if (ev) issues.push(`beats: ${where} label "${t}" makes an evidence claim on screen (${ev[0]}); remove it`);
      }
    });
  });
  return issues;
}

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
  const allText = beats.map((b) => b.narration);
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

  issues.push(...lintBeats(llm));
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
