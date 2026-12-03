import { describe, expect, it } from "vitest";
import { HOOK_PATTERNS } from "@pe/core";
import { HOOK_GUIDES } from "../src/guides";
import { hookMatchesPattern, sentences, twistSentence } from "../src/hookCheck";

const Q = "Why do people push their chair in when they leave?";
const beat0 = (twist: string) => `${Q} ${twist}`;

describe("twistSentence (D-17)", () => {
  it("is the sentence after the title question", () => {
    expect(twistSentence(beat0("It's not just manners. Your brain is closing a loop."))).toBe("It's not just manners.");
    expect(twistSentence(Q)).toBe("");
    expect(sentences("One. Two? Three!")).toEqual(["One.", "Two?", "Three!"]);
  });
});

describe("hookMatchesPattern (VAR-03, sentence 2 only under D-17)", () => {
  it("has no question pattern: the title question always opens (five patterns)", () => {
    expect(HOOK_PATTERNS).not.toContain("question");
    expect(HOOK_PATTERNS.length).toBe(5);
    expect(Object.keys(HOOK_GUIDES).sort()).toEqual([...HOOK_PATTERNS].sort());
  });

  it("fails when there is no twist line after the title", () => {
    const r = hookMatchesPattern(Q, "contradiction");
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/twist/);
  });

  it("fails a twist that answers the question outright", () => {
    for (const t of [
      "Because tidy rooms signal a rule.",
      "It's because your brain likes closure, yet nobody notices.",
      "The answer is habit, but there's more.",
      "The reason is simple: three habits.",
    ]) {
      const r = hookMatchesPattern(beat0(t), "contradiction");
      expect(r.ok, t).toBe(false);
      expect(r.reason).toMatch(/answer/);
    }
  });

  it("only sentence 2 counts, not the title or later sentences", () => {
    // The title has "you"/question words; a pattern word in sentence 3 does not count.
    expect(hookMatchesPattern(beat0("It feels so automatic. Nobody tells you why."), "nobody-tells-you").ok).toBe(false);
    expect(hookMatchesPattern("Why do three people push chairs in? It feels so automatic.", "number").ok).toBe(false);
  });

  it("number: a spelled-out number word in the twist", () => {
    expect(hookMatchesPattern(beat0("There are three quiet reasons, and the last is strange."), "number").ok).toBe(true);
    expect(hookMatchesPattern(beat0("Half of us never notice we do it."), "number").ok).toBe(true);
    expect(hookMatchesPattern(beat0("There are reasons you do this."), "number").ok).toBe(false);
  });

  it("nobody-tells-you: nobody tells/told/talks or no one tells/told", () => {
    expect(hookMatchesPattern(beat0("Nobody tells you what your brain gets out of it."), "nobody-tells-you").ok).toBe(true);
    expect(hookMatchesPattern(beat0("No one told you this part."), "nobody-tells-you").ok).toBe(true);
    expect(hookMatchesPattern(beat0("Nobody asked you to do it."), "nobody-tells-you").ok).toBe(false);
  });

  it("contradiction: a contrast word, or a not-just reversal", () => {
    expect(hookMatchesPattern(beat0("It's not just manners."), "contradiction").ok).toBe(true);
    expect(hookMatchesPattern(beat0("It changes nothing, yet you still do it."), "contradiction").ok).toBe(true);
    expect(hookMatchesPattern(beat0("It isn’t really about the chair."), "contradiction").ok).toBe(true);
    expect(hookMatchesPattern(beat0("You do it every single day."), "contradiction").ok).toBe(false);
  });

  it("scenario: second person with a verb and no question in the twist", () => {
    expect(hookMatchesPattern(beat0("You are halfway out the door when your hands do it."), "scenario").ok).toBe(true);
    expect(hookMatchesPattern(beat0("Do you even notice it?"), "scenario").ok).toBe(false);
    expect(hookMatchesPattern(beat0("Chairs are strange things."), "scenario").ok).toBe(false);
  });

  it("confession: you've done/said/felt/thought, admit it, or we all", () => {
    expect(hookMatchesPattern(beat0("Admit it, you have done this without wondering why."), "confession").ok).toBe(true);
    expect(hookMatchesPattern(beat0("We all do it at least once a day."), "confession").ok).toBe(true);
    expect(hookMatchesPattern(beat0("People do it at least once a day."), "confession").ok).toBe(false);
  });
});
