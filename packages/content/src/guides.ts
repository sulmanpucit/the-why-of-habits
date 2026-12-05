import type { Archetype, BeatType, HookPattern } from "@pe/core";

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

/**
 * Twist-line patterns (VAR-02/03 under D-17). The title question is always sentence 1; the hook
 * pattern shapes sentence 2 only, the open loop that must not answer the question.
 */
export const HOOK_GUIDES: Record<HookPattern, string> = {
  contradiction: 'Contradiction twist, e.g. "It\'s not just manners." or "It changes nothing, yet you still do it."',
  scenario: 'Scenario twist, e.g. "You are halfway out the door when your hands do it anyway."',
  "nobody-tells-you": 'Nobody-tells-you twist, e.g. "Nobody tells you what your brain gets out of it."',
  number: 'Number twist with the number spelled out, e.g. "There are three quiet reasons, and the last is strange."',
  confession: 'Confession twist, e.g. "Admit it, you have done this without ever wondering why."',
};

/**
 * Mid-video re-hook phrases (D-17 part 3). A sentence in the middle third of the beats should
 * carry one; matching ignores case and punctuation, and "here is" counts as "here's".
 */
export const REHOOK_PHRASES = [
  "here's the strange part",
  "here's the twist",
  "it goes deeper",
  "here's the weird part",
  "here's the surprising part",
  "it gets stranger",
  "here's where it gets interesting",
] as const;

export const HEDGING_RUBRIC =
  'Hedging: say "research shows" only for robust claims. For single, mixed or speculative claims use "one study found" or "psychologists think". Match each hedge to the strength you give that claim: robust -> "research shows"; single -> "one study found"; mixed or speculative -> "psychologists think" or "can". Put the hedge in the same beat as the claim. If unsure, mark the claim single and write "one study found". Never write "science proves" or "studies prove". Do not put evidence labels on screen.';

export const CARE_RULES =
  'Care rules: frame the behavior as normal. No pathology or clinical labels, no diagnosis, no medical claims, and no advice or "you should". Never write the word "disorder", even for a messy place: say "mess", "clutter" or "rule breaking" instead.';

/** One line per neon beat type: when to use it and which flat visual fields matter (D-03). */
export const BEAT_GUIDES: Record<BeatType, string> = {
  "object-action":
    "an object does something; subject = the object, mode = slide-in, slide-out, drop, shake, spin or grow, label = optional caption",
  "crossed-out": "something absent, denied or not true; subject = the thing, label = optional caption",
  eye: "watching, noticing or not looking; mode = blink, close or watch, label = optional caption",
  "kinetic-word": "one key word on screen; label = the word (one word, up to 10 letters), label2 = optional small tag",
  counter: "a number that grows; value = the final number (1-9999), label = unit word, label2 = optional badge",
  "chain-reaction": "one thing leads to the next; count = 3-7 pieces, label = start tag, label2 = end tag",
  "people-group":
    "other people or social influence; count = 2-5 figures, value = index of the highlighted figure (0 to count-1), flag = draw links between them",
  "copy-pair": "copying or learning from someone; subject = what is copied",
  "grid-fill":
    "many instances or a share of a group; subject = the item, count = 4-20 cells, value = cells filled (0 to count), label = optional caption",
  "icon-pulse": "a feeling or idea that glows; subject = the icon, flag = radiating rays",
  "closing-ring": "completion or closure; subject = the icon inside the ring",
  "progress-bar":
    "progress or something left unfinished; value = percent 0-100, flag = stalls before the end, subject = optional icon",
  "notification-badge": "a nagging reminder or pull for attention; subject = the icon, count = 1-9 on the badge",
  transform: "it is really about something else; subject = what it looks like, subject2 = what it really is",
  timeline: "change over time; ticks = 2-4 short tick labels, label = marker caption",
  "toggle-switch": "a state flip such as autopilot; label = switch name, mode = on or off",
};
