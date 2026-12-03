import { describe, expect, it } from "vitest";
import { hookMatchesPattern } from "../src/hookCheck";

describe("hookMatchesPattern (VAR-03)", () => {
  it("question: the first sentence ends with a question mark", () => {
    expect(hookMatchesPattern("Why do you talk to your dog? It cannot answer.", "question").ok).toBe(true);
    const bad = hookMatchesPattern("You talk to your dog. Why?", "question");
    expect(bad.ok).toBe(false);
    expect(bad.reason).toMatch(/question/);
  });

  it("number: a spelled-out number word in the first sentence", () => {
    expect(hookMatchesPattern("There are three reasons you do this.", "number").ok).toBe(true);
    expect(hookMatchesPattern("Half of us do this daily.", "number").ok).toBe(true);
    expect(hookMatchesPattern("There are reasons you do this. Three of them.", "number").ok).toBe(false);
  });

  it("nobody-tells-you: nobody tells/told/talks or no one tells/told", () => {
    expect(hookMatchesPattern("Nobody tells you why this feels so right.", "nobody-tells-you").ok).toBe(true);
    expect(hookMatchesPattern("No one told you this part.", "nobody-tells-you").ok).toBe(true);
    expect(hookMatchesPattern("Nobody asked you to push your chair in.", "nobody-tells-you").ok).toBe(false);
  });

  it("contradiction: a contrast word such as but, yet, anyway or instead", () => {
    expect(hookMatchesPattern("Nobody asked you to push your chair in. You did anyway. Why?", "contradiction").ok).toBe(true);
    expect(hookMatchesPattern("It changes nothing yet you still do it.", "contradiction").ok).toBe(true);
    expect(hookMatchesPattern("You push your chair in every day.", "contradiction").ok).toBe(false);
  });

  it("scenario: second person with a verb and no question in the first sentence", () => {
    expect(hookMatchesPattern("You are halfway out the door when you turn back.", "scenario").ok).toBe(true);
    expect(hookMatchesPattern("Why do you turn back at the door?", "scenario").ok).toBe(false);
    expect(hookMatchesPattern("Doors are strange things.", "scenario").ok).toBe(false);
  });

  it("confession: you've done/said/felt/thought, admit it, or we all", () => {
    expect(hookMatchesPattern("Admit it, you do this and never wonder why.", "confession").ok).toBe(true);
    expect(hookMatchesPattern("You have said this a hundred times.", "confession").ok).toBe(true);
    expect(hookMatchesPattern("We all do this at least once a day.", "confession").ok).toBe(true);
    expect(hookMatchesPattern("People do this at least once a day.", "confession").ok).toBe(false);
  });
});
