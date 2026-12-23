import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TopicsFileSchema, findBritishSpellings, tokenJaccard } from "@pe/core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const topics = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(root, "data/topics.json"), "utf8"))).topics;

const TOP10 = [
  "talk-to-pets-like-people", "pushing-your-chair-in", "hate-asking-for-help", "why-people-ghost",
  "never-post-photos", "love-doing-things-alone", "friends-have-more-friends", "baby-voice-for-dogs",
  "circles-shrink-with-age", "liking-gap",
];
const MYTH = ["crowds-and-helping", "opposites-attract-myth", "couples-look-alike", "dunbar-150-friends", "contagious-yawning"];

describe("seeded backlog", () => {
  it("has 89 topics (81 seeded + 8 owner-approved BAD habits) with unique slugs, conceptKeys and orders 1..89", () => {
    expect(topics).toHaveLength(89);
    expect(new Set(topics.map((t) => t.slug)).size).toBe(89);
    expect(new Set(topics.map((t) => t.conceptKey)).size).toBe(89);
    expect(topics.map((t) => t.order).sort((a, b) => a - b)).toEqual(Array.from({ length: 89 }, (_, i) => i + 1));
  });
  it("orders the top 10 launch slugs first", () => {
    const first = topics.filter((t) => t.order <= 10).sort((a, b) => a.order - b.order).map((t) => t.slug);
    expect(first).toEqual(TOP10);
  });
  it("has 8 series with the approved counts", () => {
    const c: Record<string, number> = {};
    for (const t of topics) c[t.series] = (c[t.series] ?? 0) + 1;
    expect(c).toEqual({
      "Pets & Us": 9, "Asking & Giving": 11, "Friends, Texts & Ghosts": 13, "Alone, Not Lonely": 8,
      "Behind the Smile": 10, "Me vs. Everyone": 12, "Everyday Autopilot": 13, "Brain Glitches": 13,
    });
  });
  it("has verified DOI sources", () => {
    for (const t of topics) {
      expect(t.sources.length).toBeGreaterThan(0);
      for (const s of t.sources) {
        expect(s.verified).toBe(true);
        expect(s.doi).toMatch(/^10\.\d{4,9}\/\S+$/);
        expect(s.url.startsWith("https://doi.org/")).toBe(true);
      }
    }
  });
  it("uses US spelling in titles and hooks", () => {
    for (const t of topics) expect(findBritishSpellings(`${t.title} ${t.hook}`)).toEqual([]);
  });
  it("flags only the 5 myth-check topics, all queued", () => {
    expect(topics.filter((t) => t.mythCheck).map((t) => t.slug).sort()).toEqual([...MYTH].sort());
    expect(topics.every((t) => t.status === "queued")).toBe(true);
  });
  it("has no near-duplicate concepts", () => {
    for (let i = 0; i < topics.length; i++)
      for (let j = i + 1; j < topics.length; j++)
        expect(tokenJaccard(topics[i].concept, topics[j].concept)).toBeLessThan(0.6);
  });
  it("has empty history", () => {
    expect(JSON.parse(readFileSync(path.join(root, "data/history.json"), "utf8"))).toEqual({ version: 1, records: [] });
  });
});
