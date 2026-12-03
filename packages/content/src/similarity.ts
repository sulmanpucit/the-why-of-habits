/**
 * Similarity gate maths (VAR-04, Pitfall 1). Pure, no network. Thresholds live in one object
 * (RESEARCH Pattern 9; baseline for two unrelated fixtures is trigram Jaccard ~0.006).
 */
import { normalizeTokens } from "@pe/core";

export const SIMILARITY_THRESHOLDS = {
  trigramJaccard: 0.12,
  openerOverlap: 0.4,
  hookPrefixWords: 5,
  verbatimRunWords: 8,
  beatBigramJaccard: 0.5,
  beatPrefix: 3,
  window: 30,
} as const;

const T = SIMILARITY_THRESHOLDS;

export interface SimilarityHistoryEntry {
  runId: string;
  scriptText: string;
}

export interface SimilarityReport {
  maxTrigram: number;
  maxOpener: number;
  hookClash: boolean;
  longestRun: number;
  /** runId of the closest history script (highest trigram, else any clash), or null. */
  against: string | null;
  issues: string[];
}

export interface BeatHistoryEntry {
  runId: string;
  beatTypes?: string[];
}

export interface BeatSequenceReport {
  maxBigram: number;
  prefixClash: boolean;
  against: string | null;
  issues: string[];
}

function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function ngrams(tokens: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= tokens.length; i++) out.add(tokens.slice(i, i + n).join(" "));
  return out;
}

/** First three tokens of every sentence. */
function openers(text: string): Set<string> {
  const out = new Set<string>();
  for (const s of text.split(/(?<=[.?!])\s+/)) {
    const toks = normalizeTokens(s).slice(0, 3);
    if (toks.length > 0) out.add(toks.join(" "));
  }
  return out;
}

function openerOverlap(a: Set<string>, b: Set<string>): number {
  const min = Math.min(a.size, b.size);
  if (min === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / min;
}

/** Longest common run of tokens (DP over two short arrays; texts are under ~200 words). */
function longestCommonRun(a: string[], b: string[]): number {
  const A = a.slice(0, 400);
  const B = b.slice(0, 400);
  let prev = new Array<number>(B.length + 1).fill(0);
  let best = 0;
  for (let i = 1; i <= A.length; i++) {
    const cur = new Array<number>(B.length + 1).fill(0);
    for (let j = 1; j <= B.length; j++) {
      if (A[i - 1] === B[j - 1]) {
        cur[j] = prev[j - 1]! + 1;
        if (cur[j]! > best) best = cur[j]!;
      }
    }
    prev = cur;
  }
  return best;
}

const fmt = (x: number) => x.toFixed(2);

/** Compares narration against the last `window` history scripts. */
export function similarityReport(text: string, history: readonly SimilarityHistoryEntry[]): SimilarityReport {
  const tokens = normalizeTokens(text);
  const tri = ngrams(tokens, 3);
  const open = openers(text);
  const hook = tokens.slice(0, T.hookPrefixWords).join(" ");

  const report: SimilarityReport = { maxTrigram: 0, maxOpener: 0, hookClash: false, longestRun: 0, against: null, issues: [] };
  const hits = { trigram: "", opener: "", hook: "", verbatim: "" };
  let closest = -1;

  for (const h of history.slice(-T.window)) {
    const ht = normalizeTokens(h.scriptText);
    const j = jaccard(tri, ngrams(ht, 3));
    const o = openerOverlap(open, openers(h.scriptText));
    const run = longestCommonRun(tokens, ht);
    const clash = tokens.length >= T.hookPrefixWords && ht.slice(0, T.hookPrefixWords).join(" ") === hook;
    if (j > report.maxTrigram) report.maxTrigram = j;
    if (j > closest) {
      closest = j;
      report.against = h.runId;
    }
    if (o > report.maxOpener) report.maxOpener = o;
    if (run > report.longestRun) report.longestRun = run;
    if (j >= T.trigramJaccard && !hits.trigram) hits.trigram = h.runId;
    if (o >= T.openerOverlap && !hits.opener) hits.opener = h.runId;
    if (clash && !hits.hook) {
      hits.hook = h.runId;
      report.hookClash = true;
    }
    if (run >= T.verbatimRunWords && !hits.verbatim) hits.verbatim = h.runId;
  }
  // Closest = highest trigram overlap; with no overlap at all, the first script that clashed (or none).
  if (closest <= 0) report.against = hits.opener || hits.hook || hits.verbatim || null;

  if (hits.trigram) {
    report.issues.push(
      `similarity: trigram (${fmt(report.maxTrigram)} >= ${T.trigramJaccard} vs ${hits.trigram}); rewrite the narration in fresh words, it is too close to a recent script`,
    );
  }
  if (hits.opener) {
    const recent = [...open].filter((x) => openers(history.find((h) => h.runId === hits.opener)!.scriptText).has(x));
    report.issues.push(
      `similarity: openers (${fmt(report.maxOpener)} >= ${T.openerOverlap} vs ${hits.opener}); avoid sentence openers used recently: ${recent.map((x) => `"${x}"`).join(", ")}`,
    );
  }
  if (hits.hook) {
    report.issues.push(`similarity: hook (first ${T.hookPrefixWords} words "${hook}" match ${hits.hook}); rephrase the opening`);
  }
  if (hits.verbatim) {
    report.issues.push(
      `similarity: verbatim (${report.longestRun} words in a row shared with ${hits.verbatim}, limit ${T.verbatimRunWords}); reword the repeated passage`,
    );
  }
  return report;
}

const bigrams = (types: readonly string[]): Set<string> => {
  const out = new Set<string>();
  for (let i = 0; i + 1 < types.length; i++) out.add(`${types[i]}>${types[i + 1]}`);
  return out;
};

/** Compares a video's beat-type sequence against the last `window` history sequences (D-03). */
export function beatSequenceReport(types: readonly string[], history: readonly BeatHistoryEntry[]): BeatSequenceReport {
  const mine = bigrams(types);
  const prefix = types.slice(0, T.beatPrefix).join(">");
  const report: BeatSequenceReport = { maxBigram: 0, prefixClash: false, against: null, issues: [] };
  let bigramHit = "";
  let prefixHit = "";
  let closest = -1;

  for (const h of history.slice(-T.window)) {
    const theirs = h.beatTypes ?? [];
    if (theirs.length === 0) continue;
    const j = jaccard(mine, bigrams(theirs));
    if (j > report.maxBigram) report.maxBigram = j;
    if (j > closest) {
      closest = j;
      report.against = h.runId;
    }
    if (j >= T.beatBigramJaccard && !bigramHit) bigramHit = h.runId;
    const clash = types.length >= T.beatPrefix && theirs.slice(0, T.beatPrefix).join(">") === prefix;
    if (clash && !prefixHit) {
      prefixHit = h.runId;
      report.prefixClash = true;
    }
  }
  if (closest <= 0) report.against = prefixHit || null;

  if (bigramHit) {
    report.issues.push(
      `similarity: beats (type-pair overlap ${fmt(report.maxBigram)} >= ${T.beatBigramJaccard} vs ${bigramHit}); reorder the visuals and mix in different beat types`,
    );
  }
  if (prefixHit) {
    report.issues.push(
      `similarity: beats (first ${T.beatPrefix} types ${types.slice(0, T.beatPrefix).join(", ")} match ${prefixHit}); open with a different sequence of beat types`,
    );
  }
  return report;
}
