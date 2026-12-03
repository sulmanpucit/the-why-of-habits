/**
 * Light hook-pattern compliance check (VAR-03). Pure heuristics over beat 0's narration; a miss
 * becomes rewrite feedback, never a hard reject.
 */
import type { HookPattern } from "@pe/core";

export interface HookCheckResult {
  ok: boolean;
  reason: string;
}

const NUMBER_WORDS =
  /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|hundred|thousand|half|dozen)\b/i;
const NOBODY = /nobody (tells|told|talks)|no one (tells|told)/i;
const CONTRAST = /\b(but|yet|anyway|actually|still|instead|opposite)\b/i;
const CONFESSION = /you('ve| have) (done|said|felt|thought)|admit it|we all/i;
/** "you" (or "you're") followed by another word: second-person present scene. */
const SECOND_PERSON = /\byou(?:'re)?\s+[a-z]+/i;

/** Sentences as splitBeats sees them: they end at . ? or ! followed by whitespace. */
export function sentences(text: string): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  return t ? t.split(/(?<=[.?!]) /) : [];
}

export function firstSentence(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  const m = t.match(/^.*?[.?!](?=\s|$)/);
  return m ? m[0] : t;
}

const HINTS: Record<HookPattern, string> = {
  question: "end the first sentence with a question mark",
  number: "put a spelled-out number word (for example three, half or a dozen) in the first sentence",
  "nobody-tells-you": 'open with "Nobody tells you" or "No one told you"',
  contradiction: "set up a contradiction with but, yet, anyway, actually, still, instead or opposite",
  scenario: 'open with a second-person present scene ("You are ...") and no question in the first sentence',
  confession: 'use a confession opener such as "Admit it", "We all" or "You have felt"',
};

export function hookMatchesPattern(beat0Narration: string, pattern: HookPattern): HookCheckResult {
  const first = firstSentence(beat0Narration);
  let ok: boolean;
  switch (pattern) {
    case "question":
      ok = first.endsWith("?");
      break;
    case "number":
      ok = NUMBER_WORDS.test(first);
      break;
    case "nobody-tells-you":
      ok = NOBODY.test(beat0Narration);
      break;
    case "contradiction":
      ok = CONTRAST.test(beat0Narration);
      break;
    case "scenario":
      ok = SECOND_PERSON.test(first) && !first.includes("?");
      break;
    case "confession":
      ok = CONFESSION.test(beat0Narration);
      break;
    default:
      ok = false;
  }
  return ok
    ? { ok, reason: `hook matches ${pattern}` }
    : { ok, reason: `hook does not match the ${pattern} pattern: ${HINTS[pattern] ?? "use the planned hook pattern"}` };
}
