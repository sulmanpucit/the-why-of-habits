import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import type { HistoryRecord, RecordIntent, RunManifest, Topic } from "@pe/core";
import { applyIntent, countUsableTopics, pendingSlugs, readManifest, writeManifest } from "../src/runState";
import { FileStateStore } from "../src/store";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
let dir: string;
let store: FileStateStore;

const manifest = (date: string, over: Partial<RunManifest> = {}): RunManifest => ({
  version: 1,
  date,
  mode: "live",
  status: "rendered",
  topicAttempts: [],
  cleared: true,
  updatedAt: "2026-12-14T05:00:00.000Z",
  ...over,
});

function hrec(slug: string, runId = slug): HistoryRecord {
  return {
    runId, date: "2026-12-14", slug, conceptKey: slug, concept: "c", series: "s", family: null, mode: "dry",
    cleared: true, archetype: "a", hookPattern: "h", layout: "l", beatTypes: [], pacingBeats: 1,
    loop: false, musicTrack: "m", voice: "v", provider: "p", scriptText: "t",
  };
}

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "pe-runstate-"));
  writeFileSync(path.join(dir, "topics.json"), readFileSync(path.join(root, "data/topics.json")));
  writeFileSync(path.join(dir, "history.json"), readFileSync(path.join(root, "data/history.json")));
  store = new FileStateStore(dir);
});

describe("manifest io", () => {
  it("round-trips and returns null when absent", async () => {
    expect(await readManifest(dir, "2026-12-14")).toBeNull();
    const m = manifest("2026-12-14", { slug: "x" });
    await writeManifest(dir, m);
    expect(await readManifest(dir, "2026-12-14")).toEqual(m);
  });
  it("rejects an invalid date before building a path", async () => {
    await expect(readManifest(dir, "../../etc")).rejects.toThrow(/invalid date/);
    await expect(writeManifest(dir, manifest("2026-12-14/../x"))).rejects.toThrow();
  });
});

describe("applyIntent", () => {
  it("success appends published history once and marks the topic used", async () => {
    const slug = (await store.loadTopics())[0].slug;
    const intent: RecordIntent = { kind: "success", slug, date: "2026-12-14", historyRecord: hrec(slug, "run-1") };
    await applyIntent(store, intent);
    await applyIntent(store, intent);
    const h = await store.loadHistory();
    expect(h).toHaveLength(1);
    expect(h[0].mode).toBe("published");
    const t = (await store.loadTopics()).find((x) => x.slug === slug)!;
    expect(t.status).toBe("used");
    expect(t.usedAt).toBe("2026-12-14");
  });
  it("failure records, rejected marks, none changes nothing", async () => {
    const [a, b] = (await store.loadTopics()).map((t) => t.slug);
    await applyIntent(store, { kind: "failure", slug: a, date: "2026-12-14", reason: "lint: x" });
    await applyIntent(store, { kind: "rejected", slug: b, reason: "factcheck-reject: y" });
    const before = readFileSync(path.join(dir, "topics.json"));
    await applyIntent(store, { kind: "none" });
    expect(readFileSync(path.join(dir, "topics.json")).equals(before)).toBe(true);
    const topics = await store.loadTopics();
    expect(topics.find((t) => t.slug === a)!.failedAttempts).toBe(1);
    expect(topics.find((t) => t.slug === b)!.status).toBe("rejected");
  });
});

describe("countUsableTopics", () => {
  it("counts only queued, unparked, non-cooling, unused, non-excluded topics", async () => {
    const base = (await store.loadTopics())[0];
    const mk = (slug: string, over: Partial<Topic> = {}): Topic => ({ ...base, slug, status: "queued", ...over });
    const topics = [
      mk("ok"),
      mk("used", { status: "used" }),
      mk("rejected", { status: "rejected" }),
      mk("parked", { failedAttempts: 3 }),
      mk("cooling", { failedAttempts: 1, lastFailure: { date: "2026-12-13", reason: "r" } }),
      mk("cooled", { failedAttempts: 1, lastFailure: { date: "2026-12-01", reason: "r" } }),
      mk("in-history"),
      mk("excluded"),
    ];
    const n = countUsableTopics(topics, [hrec("in-history")], "2026-12-14", new Set(["excluded"]));
    expect(n).toBe(2); // ok + cooled
  });
});

describe("pendingSlugs", () => {
  it("returns rendered manifests within the lookback window only", async () => {
    await writeManifest(dir, manifest("2026-12-14", { slug: "today" }));
    await writeManifest(dir, manifest("2026-12-10", { slug: "four-days" }));
    await writeManifest(dir, manifest("2026-12-01", { slug: "old" }));
    await writeManifest(dir, manifest("2026-12-12", { slug: "scheduled", status: "scheduled" }));
    await writeManifest(dir, manifest("2026-12-20", { slug: "future" }));
    mkdirSync(path.join(dir, "runs", "not-a-date"), { recursive: true });
    expect((await pendingSlugs(dir, "2026-12-14")).sort()).toEqual(["four-days", "today"]);
  });
  it("returns [] when there is no runs dir", async () => {
    expect(await pendingSlugs(dir, "2026-12-14")).toEqual([]);
  });
});
