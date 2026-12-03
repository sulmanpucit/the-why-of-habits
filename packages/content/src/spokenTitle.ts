/**
 * The topic title as narration (D-17): every video opens by speaking the title question word for
 * word. Narration bans digits, so the spoken form spells numbers out. Pure, no Node imports.
 */
import { BEAT_LIMITS, countWords, splitBeats } from "@pe/core";

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const ORDINAL: Record<string, string> = {
  one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth",
};

function under1000(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h) parts.push(`${ONES[h]} hundred`);
  if (r) parts.push(r < 20 ? ONES[r]! : `${TENS[Math.floor(r / 10)]}${r % 10 ? `-${ONES[r % 10]}` : ""}`);
  return parts.join(" ");
}

/** US-style cardinal words for 0..999,999,999 (no "and"): 150 -> "one hundred fifty". */
export function numberToWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) throw new RangeError(`numberToWords: unsupported ${n}`);
  if (n === 0) return "zero";
  const parts: string[] = [];
  const m = Math.floor(n / 1_000_000);
  const t = Math.floor((n % 1_000_000) / 1000);
  const r = n % 1000;
  if (m) parts.push(`${under1000(m)} million`);
  if (t) parts.push(`${under1000(t)} thousand`);
  if (r) parts.push(under1000(r));
  return parts.join(" ");
}

function ordinalWords(n: number): string {
  const w = numberToWords(n);
  const m = /([a-z]+)$/.exec(w)!;
  const last = m[1]!;
  const ord = ORDINAL[last] ?? (last.endsWith("y") ? `${last.slice(0, -1)}ieth` : `${last}th`);
  return w.slice(0, m.index) + ord;
}

/** Whole numbers with optional thousands commas, an optional ordinal suffix or a percent sign. */
const NUMBER_TOKEN = /(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)(st|nd|rd|th)?(%)?(?![\d]|[.,]\d)/g;

/** The title as it must be spoken: digits become words, everything else is unchanged. */
export function spokenTitle(title: string): string {
  return title.trim().replace(NUMBER_TOKEN, (_m, num: string, ord: string | undefined, pct: string | undefined) => {
    const n = Number(num.replace(/,/g, ""));
    if (!Number.isSafeInteger(n) || n > 999_999_999) return _m;
    const words = ord ? ordinalWords(n) : numberToWords(n);
    return pct ? `${words} percent` : words;
  });
}

/** Lowercase words with punctuation stripped; apostrophes join ("we're" -> "were"), hyphens split. */
export function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['‘’ʼ`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter(Boolean);
}

/** True when the narrated sentence says the title word for word (title digits spelled out). */
export function sameWords(sentence: string, title: string): boolean {
  const a = normalizeWords(sentence);
  const b = normalizeWords(spokenTitle(title));
  return a.length === b.length && a.every((w, i) => w === b[i]);
}

export interface TitleCheck {
  ok: boolean;
  spoken: string;
  issues: string[];
}

/** Can this title open a video verbatim? One question sentence, no digits left, one visual unit. */
export function checkTitle(title: string): TitleCheck {
  const spoken = spokenTitle(title);
  const issues: string[] = [];
  if (!spoken.endsWith("?")) issues.push('title must be a question ending in "?"');
  if (/[.?!]\s+\S/.test(spoken)) issues.push("title must be a single sentence");
  if (/\d/.test(spoken)) issues.push("title has a digit that cannot be spelled out");
  if (/[[\]<>]|\p{Extended_Pictographic}/u.test(spoken)) issues.push("title has a bracket or emoji");
  const n = countWords(spoken);
  if (n < BEAT_LIMITS.minUnitWords || n > BEAT_LIMITS.maxUnitWords) {
    issues.push(`title has ${n} words; a spoken opener needs ${BEAT_LIMITS.minUnitWords}-${BEAT_LIMITS.maxUnitWords} words`);
  } else if (splitBeats(spoken).length !== 1) {
    issues.push("title would split into two visual units; drop the comma");
  }
  return { ok: issues.length === 0, spoken, issues };
}
