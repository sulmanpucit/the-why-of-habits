import { BEAT_LIMITS, countWords, findBritishSpellings, splitBeats } from "@pe/core";
import type { ScriptLlm, Topic } from "@pe/core";
import { checkDenylist, type Denylist, type DenylistHit } from "./factcheck/denylist";
import { REHOOK_PHRASES } from "./guides";
import { sentences } from "./hookCheck";
import type { ScriptGate } from "./scriptLoop";
import { normalizeWords, sameWords, spokenTitle } from "./spokenTitle";

/**
 * maxLastUnitWords: a beat's last sentence also carries the scene-boundary pause, which QA counts
 * toward the 5.5 s beat cap (plan 02-10 risk), so it is held to about 3.5 s of speech.
 */
export const LINT_LIMITS = { minChars: 600, maxChars: 760, hardMaxChars: 880, maxLastUnitWords: 10 } as const;

export const CARE_PATTERN =
  /\b(diagnos\w*|disorders?|ADHD|autis\w*|clinical depression|PTSD|OCD|bipolar|narcissis\w*|psychopath\w*|sociopath\w*|mental illness|therapy|therapist|you should|you need to|seek help|cure[sd]?|treatments?)\b/i;

const BAD_CHARS = /[\d\[\]<>]|\p{Extended_Pictographic}/u;

/** D-12: evidence is never labelled on screen. */
export const ON_SCREEN_EVIDENCE = /\b(prove[sn]?|proof|evidence|science says)\b/i;

const isSentinel = (t: string) => t.trim() === "" || t.trim() === "none";

export const SENTENCE_LENGTH_PREFIX = "sentence-length:";

/** True for the consolidated sentence-length issue (also with a leading "[lint] " feedback tag). */
export function isSentenceLengthIssue(issue: string): boolean {
  return issue.replace(/^\[lint\]\s*/, "").startsWith(SENTENCE_LENGTH_PREFIX);
}

export interface SentenceOffender {
  beat: number;
  sentence: string;
  words: number;
  max: number;
  last: boolean;
}

/**
 * Every sentence over its word limit, in beat then sentence order, counted with the same
 * splitter and countWords that lint enforces. A beat's last sentence is held to 10 words, every
 * other sentence to 12.
 */
export function sentenceLengthOffenders(llm: ScriptLlm): SentenceOffender[] {
  const out: SentenceOffender[] = [];
  llm.beats.forEach((b, i) => {
    const units = splitBeats(b.narration);
    units.forEach((u, k) => {
      const last = k === units.length - 1;
      const max = last ? LINT_LIMITS.maxLastUnitWords : BEAT_LIMITS.maxUnitWords;
      const words = countWords(u);
      if (words > max) out.push({ beat: i, sentence: u, words, max, last });
    });
  });
  return out;
}

/** Visual-unit and on-screen label rules (D-02, D-12, D-16, SCRIPT-04). Issues start with "beats:". */
export function lintBeats(llm: ScriptLlm): string[] {
  const issues: string[] = [];
  let prev: { type: string; where: string } | undefined;
  const offenders = sentenceLengthOffenders(llm);
  if (offenders.length) {
    const list = offenders
      .map((o) => `beat ${o.beat} "${o.sentence}" has ${o.words} words (max ${o.max}${o.last ? ", last sentence of the beat" : ""})`)
      .join("; ");
    issues.push(
      `${SENTENCE_LENGTH_PREFIX} ${offenders.length} sentence(s) are over the word limit (words counted by code). Split or cut every one of them: ${list}. Use sentences of 4-12 words, and end every beat on a sentence of at most ${LINT_LIMITS.maxLastUnitWords} words.`,
    );
  }
  llm.beats.forEach((b, i) => {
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

// ---------------------------------------------------------------------------------------------
// D-17: question-first retention format. Both rules are rewrite feedback, never a hard reject.

/** Indices of the middle third of `n` beats, where the re-hook belongs (5 -> 1..3, 6 -> 2..3). */
export function middleBeats(n: number): number[] {
  const edge = Math.floor(n / 3);
  const out: number[] = [];
  for (let i = edge; i < n - edge; i++) out.push(i);
  return out;
}

const padWords = (t: string) => ` ${normalizeWords(t).join(" ").replace(/\bhere is\b/g, "heres")} `;
const REHOOK_KEYS = REHOOK_PHRASES.map(padWords);

/** True when the text contains a re-hook phrase from REHOOK_PHRASES. */
export function hasRehook(text: string): boolean {
  const t = padWords(text);
  return REHOOK_KEYS.some((k) => t.includes(k));
}

/**
 * D-17 format lint. Issues start with "format:".
 * 1. Sentence 1 of beat 0 is the topic title question, word for word (case and punctuation
 *    ignored, title digits spoken as words).
 * 2. Soft: some sentence in the middle third of the beats carries a re-hook phrase.
 */
export function lintFormat(llm: ScriptLlm, topic: Pick<Topic, "title">): string[] {
  const issues: string[] = [];
  const spoken = spokenTitle(topic.title);
  const opener = sentences(llm.beats[0]?.narration ?? "")[0] ?? "";
  if (!sameWords(opener, topic.title)) {
    issues.push(
      `format: beat 0 must open with the title question, word for word: "${spoken}" Then put the twist line in the next sentence.`,
    );
  }
  const mid = middleBeats(llm.beats.length);
  if (!mid.some((i) => sentences(llm.beats[i]?.narration ?? "").some(hasRehook))) {
    issues.push(
      `format: no mid-video re-hook; open a sentence in beat ${mid[0]}${mid.length > 1 ? `-${mid[mid.length - 1]}` : ""} with a re-hook such as "But here's the strange part", "Here's the twist" or "And it goes deeper"`,
    );
  }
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

/** Base lint plus the D-17 format rules for one topic (the standalone `script` command). */
export function formatLintGate(topic: Pick<Topic, "title">): ScriptGate {
  return {
    name: "lint",
    exitCode: 10,
    async check({ llm }) {
      const issues = [...lintScriptBase(llm), ...lintFormat(llm, topic)];
      return { status: issues.length ? "rewrite" : "pass", issues };
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Plan 02-09: deterministic fact lint (FACT-02, FACT-04, SCRIPT-04; D-12, D-14, D-15).
// These rules override the LLM checker: they run first and cannot be argued with.

/** Words that make a weak claim honest (D-12). A mixed/single/speculative claim's beat needs one. */
export const HEDGES = [
  "one study",
  "a study",
  "researchers think",
  "psychologists think",
  "may",
  "might",
  "can",
  "one idea",
  "partly",
  "suggests",
  "likely",
  "seems",
  "no one has studied",
] as const;

/** Overclaims that are never allowed in narration (D-12). */
export const BANNED_PHRASES = [
  "science proves",
  "science has proven",
  "scientifically proven",
  "scientists proved",
  "scientists have proven",
  "it's proven",
  "studies prove",
  "research proves",
  "proven fact",
  "always works",
  "never fails",
  "guaranteed",
] as const;

/** Phrasing reserved for robust findings. */
const ROBUST_ONLY = /\b(research|studies|science) (shows?|has shown|have shown|confirms?)\b/i;

/** Pathologizing labels (D-14), in addition to CARE_PATTERN. */
export const PATHOLOGY_PATTERN =
  /\b(narcissists?|narcissistic|psychopaths?|psychopathic|sociopaths?|sociopathic|toxic|mentally ill|disorders?|diagnos(?:e|es|ed|is|ing)|symptoms?|red flags?)\b/i;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phraseRe = (list: readonly string[], flags: string) => new RegExp(`\\b(${list.map(escapeRe).join("|")})\\b`, flags);
const HEDGE_RE = phraseRe(HEDGES, "i");
const BANNED_RE = phraseRe(BANNED_PHRASES, "gi");
const YEAR_RE = /\b(1[5-9]\d\d|20\d\d)\b/g;
const ET_AL_RE = /\bet\.? al\b/i;
const WEAK_LABELS = new Set(["mixed", "single", "speculative"]);

const straight = (t: string) => t.replace(/[‘’]/g, "'");

/** Family names from "Family, Given; Family, Given" or "A, B, C" author strings (3+ letters only). */
export function sourceSurnames(authors: string): string[] {
  let parts: string[];
  if (authors.includes(";")) {
    parts = authors.split(";").map((a) => a.split(",")[0] ?? "");
  } else {
    const p = authors.split(/,|\band\b|&/);
    parts = p.length === 2 ? [p[0] ?? ""] : p;
  }
  return [...new Set(parts.map((s) => s.trim()).filter((s) => /^\p{Lu}[\p{L}'-]{2,}$/u.test(s)))];
}

/**
 * Fact lint for one script against its topic. Issues start with "hedging:", "banned:",
 * "citation:" or "care:". An empty array means the script is clean.
 */
export function lintFact(llm: ScriptLlm, topic: Topic): string[] {
  const issues: string[] = [];
  const narr = llm.beats.map((b) => straight(b.narration));
  const all = narr.join(" ");

  // Hedging bound to each claim's evidence label (FACT-04).
  llm.claims.forEach((c, k) => {
    if (!WEAK_LABELS.has(c.evidence)) return;
    const text = narr[c.beat_index];
    if (text === undefined) return;
    const robust = text.match(ROBUST_ONLY);
    if (robust) {
      issues.push(
        `hedging: beat ${c.beat_index} says "${robust[0]}" but claim ${k} is ${c.evidence}; use "one study found" or "psychologists think"`,
      );
    } else if (!HEDGE_RE.test(text)) {
      issues.push(
        `hedging: beat ${c.beat_index} states a ${c.evidence} claim (claim ${k}) without a hedge; add one such as "one study found", "psychologists think" or "can"`,
      );
    }
  });

  const banned = new Set((all.match(BANNED_RE) ?? []).map((m) => m.toLowerCase()));
  if (banned.size) issues.push(`banned: remove overclaiming phrasing (${[...banned].join(", ")}); hedge to match the evidence`);

  // Citations: narration may only name what a claim actually cites from the closed source list.
  const cited = new Set<number>();
  llm.claims.forEach((c, k) => {
    if (c.source_index >= topic.sources.length) {
      issues.push(`citation: claim ${k} cites source ${c.source_index}, but the topic has only ${topic.sources.length} sources`);
    } else if (c.source_index >= 0) cited.add(c.source_index);
  });
  const citedYears = new Set([...cited].map((i) => topic.sources[i]!.year));
  for (const y of new Set(all.match(YEAR_RE) ?? [])) {
    if (!citedYears.has(Number(y))) {
      issues.push(`citation: narration mentions ${y}, which is not the year of a cited source; say "one study" instead`);
    }
  }
  topic.sources.forEach((s, i) => {
    if (cited.has(i)) return;
    for (const name of sourceSurnames(s.authors)) {
      if (new RegExp(`\\b${escapeRe(name)}\\b`, "u").test(all)) {
        issues.push(`citation: narration names ${name}, but no claim cites source ${i}; cite it or say "one study"`);
      }
    }
  });
  if (ET_AL_RE.test(all)) issues.push(`citation: do not say "et al" in narration; name at most "a study"`);

  // Pathologizing labels (D-14).
  const labels = new Set<string>();
  for (const t of narr) for (const m of t.match(new RegExp(PATHOLOGY_PATTERN.source, "gi")) ?? []) labels.add(m.toLowerCase());
  if (labels.size) {
    issues.push(`care: remove pathologizing labels (${[...labels].join(", ")}); describe the behavior as normal, never as a diagnosis`);
  }
  return issues;
}

/** Issue text for a denylist reject, shared with the dry-run lint gate. */
export function denylistIssue(hit: DenylistHit): string {
  return `myth: beat ${hit.beatIndex} states the "${hit.entryId}" myth as true; a myth asserted is not rewritable`;
}

/** Deterministic fact gate: a denylisted myth rejects (not rewritable); lint issues rewrite. */
export function factLintGate(topic: Topic, denylist: Denylist): ScriptGate {
  return {
    name: "lint-fact",
    exitCode: 10,
    async check({ llm }) {
      const rejects = checkDenylist(llm, topic, denylist).filter((h) => h.action === "reject");
      if (rejects.length) return { status: "reject", issues: rejects.map(denylistIssue) };
      const issues = lintFact(llm, topic);
      return { status: issues.length ? "rewrite" : "pass", issues };
    },
  };
}
