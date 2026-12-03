/**
 * Light hook-pattern compliance check (VAR-03 under D-17). The title question is always sentence 1
 * of beat 0 (enforced by lintFormat); the rotating hook pattern shapes sentence 2, the open-loop
 * twist, which must not answer the question outright. Pure heuristics; a miss becomes rewrite
 * feedback, never a hard reject.
 */
import type { HookPattern } from "@pe/core";

export interface HookCheckResult {
  ok: boolean;
  reason: string;
}

const NUMBER_WORDS =
  /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|hundred|thousand|half|dozen)\b/i;
const NOBODY = /nobody (tells|told|talks)|no one (tells|told)/i;
const CONTRAST = /\b(but|yet|anyway|actually|still|instead|opposite)\b|\b(?:not|isn't|aren't|wasn't) (?:just|only|really|about)\b/i;
const CONFESSION = /you('ve| have) (done|said|felt|thought)|admit it|we all/i;
/** "you" (or "you're") followed by another word: second-person present scene. */
const SECOND_PERSON = /\byou(?:'re)?\s+[a-z]+/i;
/** A twist that gives the answer away instead of opening a loop. */
const ANSWERS =
  /^(?:(?:it's|it is|that's|that is|this is|we do it|people do it|you do it)\s+)?(?:simply\s+|just\s+|mostly\s+)?because\b|^the (?:simple\s+)?(?:answer|reason|explanation) is\b|^(?:it|this|that) (?:all\s+)?comes down to\b/i;

const straight = (t: string) => t.replace(/[‘’]/g, "'");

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

/** Sentence 2 of beat 0: the open-loop twist after the title question ("" when missing). */
export function twistSentence(beat0Narration: string): string {
  return sentences(beat0Narration)[1] ?? "";
}

const HINTS: Record<HookPattern, string> = {
  number: "put a spelled-out number word (for example three, half or a dozen) in the twist line",
  "nobody-tells-you": 'make the twist line "Nobody tells you ..." or "No one told you ..."',
  contradiction: 'make the twist line a reversal, such as "It\'s not just manners." or a line with but, yet, still or instead',
  scenario: 'make the twist line a second-person present scene ("You are ...") with no question',
  confession: 'make the twist line a confession such as "Admit it, ...", "We all ..." or "You have felt ..."',
};

export function hookMatchesPattern(beat0Narration: string, pattern: HookPattern): HookCheckResult {
  const twist = straight(twistSentence(beat0Narration));
  if (!twist) {
    return { ok: false, reason: "has no twist line: after the title question, add one open-loop sentence in beat 0" };
  }
  if (ANSWERS.test(twist)) {
    return {
      ok: false,
      reason: `twist line "${twist}" answers the question outright; open a curiosity gap instead and save the answer for the body`,
    };
  }
  let ok: boolean;
  switch (pattern) {
    case "number":
      ok = NUMBER_WORDS.test(twist);
      break;
    case "nobody-tells-you":
      ok = NOBODY.test(twist);
      break;
    case "contradiction":
      ok = CONTRAST.test(twist);
      break;
    case "scenario":
      ok = SECOND_PERSON.test(twist) && !twist.includes("?");
      break;
    case "confession":
      ok = CONFESSION.test(twist);
      break;
    default:
      ok = false;
  }
  return ok
    ? { ok, reason: `twist matches ${pattern}` }
    : { ok, reason: `twist line does not match the ${pattern} pattern: ${HINTS[pattern] ?? "use the planned hook pattern"}` };
}
