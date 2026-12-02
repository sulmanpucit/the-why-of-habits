import type { Archetype, HookPattern } from "@pe/core";

export const ARCHETYPE_GUIDES: Record<Archetype, string> = {
  "myth-flip":
    "Myth-flip: state a common belief, then reverse it with what the research actually suggests. Use only for myth-check or robust topics.",
  "because-reasons":
    "Because-reasons: give three short, distinct reasons the habit happens, each one sentence, in plain words.",
  "experiment-story":
    "Experiment-story: tell one named study from the source list: the setup, the result, then the so-what for everyday life.",
  "scenario-mechanism-reframe":
    "Scenario-mechanism-reframe: open with a second-person micro-scene, explain the mechanism behind it, then reframe the habit as ordinary. Best for speculative topics.",
  countdown:
    "Countdown: three numbered reasons, spoken as words (first, second, third), never digits. Build to the strongest reason last.",
};

export const HOOK_GUIDES: Record<HookPattern, string> = {
  contradiction: 'Contradiction opener, e.g. "Nobody asked you to do it. You did anyway. Why?"',
  question: 'Question opener, e.g. "Why do you always do this without thinking?"',
  scenario: 'Scenario opener, e.g. "You are halfway out the door when you turn back."',
  "nobody-tells-you": 'Nobody-tells-you opener, e.g. "Nobody tells you why this tiny habit feels so right."',
  number: 'Number opener with the number spelled out, e.g. "There are three reasons you do this."',
  confession: 'Confession opener, e.g. "Admit it, you do this and never wonder why."',
};

export const HEDGING_RUBRIC =
  'Hedging: say "research shows" only for robust claims. For single, mixed or speculative claims use "one study found" or "psychologists think". Never write "science proves" or "studies prove". Do not put evidence labels on screen.';

export const CARE_RULES =
  'Care rules: frame the behavior as normal. No pathology or clinical labels, no diagnosis, no medical claims, and no advice or "you should".';
