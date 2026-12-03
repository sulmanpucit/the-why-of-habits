import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkTitle, normalizeWords, numberToWords, sameWords, spokenTitle } from "../src/spokenTitle";

const root = path.resolve(__dirname, "../../..");

describe("numberToWords", () => {
  it.each([
    [0, "zero"],
    [7, "seven"],
    [15, "fifteen"],
    [40, "forty"],
    [42, "forty-two"],
    [100, "one hundred"],
    [150, "one hundred fifty"],
    [999, "nine hundred ninety-nine"],
    [1000, "one thousand"],
    [12500, "twelve thousand five hundred"],
  ])("%i -> %s", (n, w) => {
    expect(numberToWords(n)).toBe(w);
  });
});

describe("spokenTitle", () => {
  it("leaves a title without digits unchanged", () => {
    expect(spokenTitle("Why do people push their chair in when they leave?")).toBe("Why do people push their chair in when they leave?");
  });

  it("spells out digits, thousands separators, ordinals and percent", () => {
    expect(spokenTitle("Why do people say we can only have 150 friends?")).toBe("Why do people say we can only have one hundred fifty friends?");
    expect(spokenTitle("Why do 1,000 people agree?")).toBe("Why do one thousand people agree?");
    expect(spokenTitle("Why is the 2nd try easier?")).toBe("Why is the second try easier?");
    expect(spokenTitle("Why do 90% of us do this?")).toBe("Why do ninety percent of us do this?");
  });
});

describe("normalizeWords / sameWords", () => {
  it("lowercases, strips punctuation and treats apostrophes and hyphens consistently", () => {
    expect(normalizeWords("Why do we say 'I'm fine' when we're not?")).toEqual(["why", "do", "we", "say", "im", "fine", "when", "were", "not"]);
    expect(normalizeWords("Why don’t we send that thank-you message?")).toEqual(["why", "dont", "we", "send", "that", "thank", "you", "message"]);
  });

  it("compares a narrated sentence with a title, spelling the title's digits out", () => {
    expect(sameWords("why do people say we can only have one hundred fifty friends", "Why do people say we can only have 150 friends?")).toBe(true);
    expect(sameWords("Why do people push their chairs in?", "Why do people push their chair in when they leave?")).toBe(false);
  });
});

describe("checkTitle", () => {
  it("accepts a one-sentence question that fits one visual unit", () => {
    expect(checkTitle("Why do people push their chair in when they leave?")).toEqual({
      ok: true,
      spoken: "Why do people push their chair in when they leave?",
      issues: [],
    });
  });

  it("rejects a title that is not a question, has two sentences or will not convert", () => {
    expect(checkTitle("People push chairs in.").issues.some((i) => i.includes('"?"'))).toBe(true);
    expect(checkTitle("Chairs. Why do we push them in?").ok).toBe(false);
    expect(checkTitle("Why do 3.5 people do this?").issues.some((i) => i.includes("digit"))).toBe(true);
    expect(checkTitle("Why?").issues.some((i) => i.includes("words"))).toBe(true);
  });

  it("reports which backlog titles cannot open a video verbatim (report only)", () => {
    const topics: Array<{ slug: string; title: string }> = JSON.parse(readFileSync(path.join(root, "data/topics.json"), "utf8")).topics;
    const bad = topics.map((t) => ({ slug: t.slug, ...checkTitle(t.title) })).filter((r) => !r.ok);
    // Report, never edit the backlog: the list is printed for the owner.
    if (bad.length) console.warn(`spoken-title check: ${bad.map((b) => `${b.slug} (${b.issues.join("; ")})`).join(", ")}`);
    expect(topics.length).toBeGreaterThan(0);
    for (const t of topics) expect(spokenTitle(t.title)).not.toMatch(/\d/);
  });
});
