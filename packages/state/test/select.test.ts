import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TopicsFileSchema } from "@pe/core";
import type { HistoryRecord, Topic } from "@pe/core";
import { MAX_FAILED_ATTEMPTS, TopicUnavailableError, selectNextTopic } from "../src/select";

function topic(over: Partial<Topic> & { slug: string; order: number }): Topic {
  return {
    series: "A",
    title: "Why?",
    hook: "h",
    concept: `concept ${over.slug} unique${over.order} word${over.order}x`,
    conceptKey: `key-${over.slug}`,
    family: null,
    mythCheck: false,
    sources: [{ authors: "a", year: 2000, title: "t", venue: "v", doi: "10.1/x", url: "https://doi.org/10.1/x", verified: true }],
    evidence: "robust",
    visualIdea: "v",
    notes: "n",
    status: "queued",
    ...over,
  };
}

function rec(t: Topic, date: string, over: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    runId: `r-${t.slug}`, date, slug: t.slug, conceptKey: t.conceptKey, concept: t.concept, series: t.series,
    family: t.family, mode: "dry", cleared: true, archetype: "a", hookPattern: "h", layout: "l", palette: "p",
    sceneTypes: [], pacingBeats: 1, loop: false, musicTrack: "m", voice: "v", provider: "p", scriptText: "s",
    ...over,
  };
}

const opts = { date: "2026-12-03", seed: "s" };
const launch = Array.from({ length: 10 }, (_, i) => topic({ slug: `l${i + 1}`, order: i + 1, series: "L" }));

describe("selectNextTopic", () => {
  it("selects the lowest order on empty history", () => {
    const ts = [topic({ slug: "b", order: 2 }), topic({ slug: "a", order: 1 })];
    expect(selectNextTopic(ts, [], opts).slug).toBe("a");
  });
  it("never selects a slug in history", () => {
    const ts = [topic({ slug: "a", order: 1 }), topic({ slug: "b", order: 2 })];
    expect(selectNextTopic(ts, [rec(ts[0], "2026-01-01")], opts).slug).toBe("b");
  });
  it("never selects a conceptKey in history under another slug", () => {
    const a = topic({ slug: "a", order: 1 });
    const b = topic({ slug: "b", order: 2, conceptKey: a.conceptKey });
    const c = topic({ slug: "c", order: 3 });
    expect(selectNextTopic([b, c], [rec(a, "2026-01-01")], opts).slug).toBe("c");
  });
  it("skips concepts with token Jaccard >= 0.6", () => {
    const a = topic({ slug: "a", order: 1, concept: "the spotlight effect in crowds" });
    const b = topic({ slug: "b", order: 2, concept: "spotlight effect in crowds" });
    const c = topic({ slug: "c", order: 3 });
    expect(selectNextTopic([b, c], [rec(a, "2026-01-01")], opts).slug).toBe("c");
  });
  it("skips used and rejected statuses", () => {
    const ts = [topic({ slug: "a", order: 1, status: "used" }), topic({ slug: "b", order: 2, status: "rejected" }), topic({ slug: "c", order: 3 })];
    expect(selectNextTopic(ts, [], opts).slug).toBe("c");
  });
  it("honors an eligible explicit slug", () => {
    const ts = [topic({ slug: "a", order: 1 }), topic({ slug: "b", order: 2 })];
    expect(selectNextTopic(ts, [], { ...opts, slug: "b" }).slug).toBe("b");
  });
  it("throws typed reasons for explicit slugs", () => {
    const a = topic({ slug: "a", order: 1, status: "used" });
    const b = topic({ slug: "b", order: 2, status: "rejected" });
    const c = topic({ slug: "c", order: 3, conceptKey: "dup" });
    const reason = (slug: string, h: HistoryRecord[] = []) => {
      try {
        selectNextTopic([a, b, c], h, { ...opts, slug });
      } catch (e) {
        return e instanceof TopicUnavailableError ? e.reason : "other";
      }
      return "none";
    };
    expect(reason("zzz")).toBe("unknown");
    expect(reason("a")).toBe("used");
    expect(reason("b")).toBe("rejected");
    expect(reason("c", [rec(topic({ slug: "x", order: 9, conceptKey: "dup" }), "2026-01-01")])).toBe("duplicate-concept");
  });
  it("skips a topic whose family was used within 21 days after the launch ten", () => {
    const f1 = topic({ slug: "f1", order: 11, series: "F", family: "fam" });
    const f2 = topic({ slug: "f2", order: 12, series: "G", family: "fam" });
    const o = topic({ slug: "o", order: 13, series: "H" });
    const ts = [...launch.map((t) => ({ ...t, status: "used" as const })), f1, f2, o];
    const h = [rec(f1, "2026-11-20", { slug: "prev", conceptKey: "prev" })];
    expect(selectNextTopic(ts, h, opts).slug).toBe("o");
    expect(selectNextTopic(ts, h, { ...opts, date: "2027-01-15" }).slug).toBe("f2");
  });
  it("avoids the series of the last 2 records, then fewest-used series, then order", () => {
    const hist = [
      rec(topic({ slug: "h1", order: 91, series: "A" }), "2026-11-01"),
      rec(topic({ slug: "h2", order: 92, series: "B" }), "2026-11-02"),
    ];
    const ts = [
      ...launch.map((t) => ({ ...t, status: "used" as const })),
      topic({ slug: "a1", order: 11, series: "A" }),
      topic({ slug: "b1", order: 12, series: "B" }),
      topic({ slug: "c1", order: 13, series: "C" }),
    ];
    expect(selectNextTopic(ts, hist, opts).slug).toBe("c1");
  });
  it("falls back to recent series when it is the only one left", () => {
    const hist = [rec(topic({ slug: "h1", order: 91, series: "A" }), "2026-11-01")];
    const ts = [...launch.map((t) => ({ ...t, status: "used" as const })), topic({ slug: "a1", order: 11, series: "A" })];
    expect(selectNextTopic(ts, hist, opts).slug).toBe("a1");
  });
  it("throws exhausted when nothing is eligible", () => {
    const ts = [topic({ slug: "a", order: 1, status: "used" })];
    expect(() => selectNextTopic(ts, [], opts)).toThrowError(TopicUnavailableError);
    try {
      selectNextTopic(ts, [], opts);
    } catch (e) {
      expect((e as TopicUnavailableError).reason).toBe("exhausted");
    }
  });
  it("picks talk-to-pets-like-people first from the real backlog", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const real = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(root, "data/topics.json"), "utf8"))).topics;
    expect(selectNextTopic(real, [], opts).slug).toBe("talk-to-pets-like-people");
  });
});

describe("failed topics never block the daily run", () => {
  it("skips a topic in its failure cool-down, then retries it after the cool-down", () => {
    const ts = [
      topic({ slug: "hard", order: 1, failedAttempts: 1, lastFailure: { date: "2026-12-02", reason: "exhausted" } }),
      topic({ slug: "next", order: 2 }),
    ];
    expect(selectNextTopic(ts, [], { date: "2026-12-03", seed: "s" }).slug).toBe("next");
    expect(selectNextTopic(ts, [], { date: "2026-12-06", seed: "s" }).slug).toBe("hard");
  });

  it("parks a topic after MAX_FAILED_ATTEMPTS failures, but --topic can still force it", () => {
    const ts = [
      topic({ slug: "hard", order: 1, failedAttempts: MAX_FAILED_ATTEMPTS, lastFailure: { date: "2026-11-01", reason: "exhausted" } }),
      topic({ slug: "next", order: 2 }),
    ];
    expect(selectNextTopic(ts, [], { date: "2026-12-03", seed: "s" }).slug).toBe("next");
    expect(selectNextTopic(ts, [], { date: "2026-12-03", seed: "s", slug: "hard" }).slug).toBe("hard");
  });
});
