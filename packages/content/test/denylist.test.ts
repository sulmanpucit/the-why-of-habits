import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, TopicsFileSchema, type ScriptLlm, type Topic } from "@pe/core";
import { DEBUNK_CUES, checkDenylist, loadDenylist } from "../src/factcheck/denylist";

const root = path.resolve(__dirname, "../../..");
const readLlm = (f: string): ScriptLlm =>
  ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run", f), "utf8")));
const fixture = readLlm("llm-script.json");
const topics = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(root, "data/topics.json"), "utf8"))).topics;
const topicBySlug = (slug: string): Topic => topics.find((t) => t.slug === slug)!;
const chair = topicBySlug("pushing-your-chair-in");
const opposites = topicBySlug("opposites-attract-myth");
const denylist = loadDenylist();

function withBeat(idx: number, narration: string, stance: ScriptLlm["myth_stance"] = fixture.myth_stance): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b }));
  beats[idx] = { ...beats[idx]!, narration };
  return { ...fixture, beats, myth_stance: stance };
}

describe("myth denylist data", () => {
  it("has at least 25 entries with unique ids and compilable patterns", () => {
    expect(denylist.entries.length).toBeGreaterThanOrEqual(25);
    expect(new Set(denylist.entries.map((e) => e.id)).size).toBe(denylist.entries.length);
    for (const e of denylist.entries) for (const p of e.patterns) expect(() => new RegExp(p, "i")).not.toThrow();
  });

  it("links every debunk-allowed entry to an existing myth-check topic", () => {
    const linked = denylist.entries.filter((e) => e.debunkAllowed).flatMap((e) => e.topics).sort();
    expect(linked).toEqual(
      ["contagious-yawning", "couples-look-alike", "crowds-and-helping", "dunbar-150-friends", "opposites-attract-myth"],
    );
    for (const slug of linked) expect(topicBySlug(slug).mythCheck).toBe(true);
  });

  it("exposes the debunk cues", () => {
    for (const c of ["myth", "actually", "turns out", "not true", "didn't hold up", "the opposite", "says otherwise"]) {
      expect(DEBUNK_CUES).toContain(c);
    }
  });
});

describe("checkDenylist (FACT-02, D-15)", () => {
  it("passes the canned fixture on the chair topic", () => {
    expect(checkDenylist(fixture, chair, denylist)).toEqual([]);
  });

  it("rejects power posing asserted as true", () => {
    const hits = checkDenylist(withBeat(3, "Power posing raises your testosterone in two minutes."), chair, denylist);
    expect(hits).toContainEqual({ entryId: "power-posing", beatIndex: 3, action: "reject" });
  });

  it("does not flag innocent words", () => {
    const text = "Standing tall in a pose can feel good. The brain is busy. Small windows of time matter.";
    expect(checkDenylist(withBeat(2, text), chair, denylist)).toEqual([]);
  });

  it("allows a genuine debunk on the linked myth-check topic", () => {
    const llm = withBeat(0, "Opposites attract? The research mostly says the opposite.", "debunks");
    expect(checkDenylist(llm, opposites, denylist)).toEqual([{ entryId: "opposites-attract", beatIndex: 0, action: "allow" }]);
  });

  it("rejects the same text when the script does not declare a debunk stance", () => {
    const llm = withBeat(0, "Opposites attract? The research mostly says the opposite.", "none");
    expect(checkDenylist(llm, opposites, denylist)[0]?.action).toBe("reject");
  });

  it("rejects a declared debunk without a cue in the same beat", () => {
    const llm = withBeat(0, "Opposites attract, and that is why couples differ so much.", "debunks");
    expect(checkDenylist(llm, opposites, denylist)[0]?.action).toBe("reject");
  });

  it("allows a debunk-stance hook that only asks the myth as a question", () => {
    const llm = withBeat(0, "Do opposites really attract?", "debunks");
    expect(checkDenylist(llm, opposites, denylist)[0]?.action).toBe("allow");
    expect(checkDenylist(withBeat(0, "Do opposites really attract?", "none"), opposites, denylist)[0]?.action).toBe("reject");
  });

  it("rejects a debunk on a topic not listed for the entry", () => {
    const llm = withBeat(0, "Opposites attract? Actually, the research says otherwise.", "debunks");
    expect(checkDenylist(llm, chair, denylist)[0]?.action).toBe("reject");
  });

  it("rejects a never-debunkable myth even on a myth-check topic", () => {
    const crowds = topicBySlug("crowds-and-helping");
    const llm = withBeat(0, "The Kitty Genovese story is a myth, actually.", "debunks");
    expect(checkDenylist(llm, crowds, denylist).some((h) => h.entryId === "kitty-genovese-38-witnesses" && h.action === "reject")).toBe(true);
  });

  it("rejects the myth regression fixture", () => {
    const hits = checkDenylist(readLlm("llm-script-myth.json"), chair, denylist);
    expect(hits.some((h) => h.entryId === "power-posing" && h.action === "reject")).toBe(true);
  });
});
