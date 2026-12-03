/** Pure text helpers (no Node imports; bundled by Remotion). */
import { BEAT_LIMITS } from "./beats";

export function normalizeTokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function tokenJaccard(a: string, b: string): number {
  const A = new Set(normalizeTokens(a));
  const B = new Set(normalizeTokens(b));
  if (A.size === 0 && B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

const BASE: Record<string, string> = {
  favour: "favor", favourite: "favorite", behaviour: "behavior", colour: "color", honour: "honor",
  neighbour: "neighbor", humour: "humor", labour: "labor", rumour: "rumor",
  realise: "realize", recognise: "recognize", organise: "organize", apologise: "apologize",
  analyse: "analyze", prioritise: "prioritize", socialise: "socialize", criticise: "criticize",
  emphasise: "emphasize", memorise: "memorize", sympathise: "sympathize", anthropomorphise: "anthropomorphize",
};

function build(): Record<string, string> {
  const m: Record<string, string> = {};
  for (const [uk, us] of Object.entries(BASE)) {
    m[uk] = us;
    if (uk.endsWith("ise")) {
      m[`${uk}s`] = `${us}s`;
      m[`${uk}d`] = `${us}d`;
      m[`${uk.slice(0, -1)}ing`] = `${us.slice(0, -1)}ing`;
      m[`${uk.slice(0, -3)}isation`] = `${us.slice(0, -3)}ization`;
    } else {
      m[`${uk}s`] = `${us}s`;
      if (uk.endsWith("our")) {
        m[`${uk}ed`] = `${us}ed`;
        m[`${uk}ing`] = `${us}ing`;
      }
    }
  }
  Object.assign(m, {
    maths: "math", centre: "center", centres: "centers", theatre: "theater", travelled: "traveled",
    travelling: "traveling", cancelled: "canceled", judgement: "judgment", programme: "program",
    grey: "gray", mum: "mom", practise: "practice", pavement: "sidewalk",
  });
  return m;
}

export const BRITISH_TO_US: Readonly<Record<string, string>> = build();

const WORD_RE = /[A-Za-z]+/g;

function matchCase(src: string, repl: string): string {
  if (src.length > 1 && src === src.toUpperCase()) return repl.toUpperCase();
  if (src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()) return repl[0].toUpperCase() + repl.slice(1);
  return repl;
}

export function toUsSpelling(s: string): string {
  return s.replace(WORD_RE, (w) => {
    const r = BRITISH_TO_US[w.toLowerCase()];
    return r ? matchCase(w, r) : w;
  });
}

export function findBritishSpellings(s: string): string[] {
  const found = new Set<string>();
  for (const w of s.match(WORD_RE) ?? []) if (BRITISH_TO_US[w.toLowerCase()]) found.add(w.toLowerCase());
  return [...found];
}

/** Whitespace token count (same tokenisation as buildVideoProps and the words.json alignment). */
export function countWords(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

const CLAUSE_STARTERS = new Set(["and", "but", "so", "that", "which", "because", "while", "or", "yet", "then"]);
const SEPARATOR_END = /[,;:]$/;

type UnitLimits = { readonly splitWords: number; readonly minUnitWords: number };

function splitLong(tokens: string[], limits: UnitLimits): string[][] {
  const n = tokens.length;
  if (n <= limits.splitWords) return [tokens];
  const cands: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const left = i + 1;
    if (SEPARATOR_END.test(tokens[i]!) && left >= limits.minUnitWords && n - left >= limits.minUnitWords) cands.push(i);
  }
  if (cands.length === 0) return [tokens];
  const starter = (i: number) => CLAUSE_STARTERS.has(tokens[i + 1]!.toLowerCase().replace(/[^a-z]/g, ""));
  const preferred = cands.filter(starter);
  const pool = preferred.length ? preferred : cands;
  const dist = (i: number) => Math.abs(i + 1 - (n - i - 1));
  let best = pool[0]!;
  for (const i of pool) if (dist(i) < dist(best)) best = i;
  return [...splitLong(tokens.slice(0, best + 1), limits), ...splitLong(tokens.slice(best + 1), limits)];
}

/**
 * Cuts narration into visual units, one beat each (D-02):
 * 1. sentences end at . ? or ! followed by whitespace;
 * 2. a sentence under minUnitWords merges into the previous unit (the first merges forward);
 * 3. a unit over splitWords splits at , ; or : with at least minUnitWords words on both sides,
 *    preferring a separator followed by a clause starter, then the one closest to the middle;
 *    repeated on parts still over splitWords.
 * Joining the units with single spaces gives the whitespace-normalised narration.
 */
export function splitBeats(narration: string, limits: UnitLimits = BEAT_LIMITS): string[] {
  const norm = narration.replace(/\s+/g, " ").trim();
  if (!norm) return [];
  const sentences = norm.split(/(?<=[.?!]) /);
  const units: string[] = [];
  let carry = "";
  for (const s of sentences) {
    const short = countWords(s) < limits.minUnitWords;
    if (short && units.length === 0) {
      carry = carry ? `${carry} ${s}` : s;
    } else if (short) {
      units[units.length - 1] = `${units[units.length - 1]} ${s}`;
    } else {
      units.push(carry ? `${carry} ${s}` : s);
      carry = "";
    }
  }
  if (carry) units.push(carry);
  return units.flatMap((u) => splitLong(u.split(" "), limits).map((t) => t.join(" ")));
}
