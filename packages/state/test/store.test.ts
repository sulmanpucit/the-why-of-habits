import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import type { HistoryRecord } from "@pe/core";
import { FileStateStore } from "../src/store";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
let dir: string;
let store: FileStateStore;

function hrec(slug: string): HistoryRecord {
  return {
    runId: slug, date: "2026-12-03", slug, conceptKey: slug, concept: "c", series: "s", family: null, mode: "dry",
    cleared: true, archetype: "a", hookPattern: "h", layout: "l", palette: "p", sceneTypes: [], pacingBeats: 1,
    loop: false, musicTrack: "m", voice: "v", provider: "p", scriptText: "t",
  };
}

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "pe-state-"));
  writeFileSync(path.join(dir, "topics.json"), readFileSync(path.join(root, "data/topics.json")));
  writeFileSync(path.join(dir, "history.json"), readFileSync(path.join(root, "data/history.json")));
  store = new FileStateStore(dir);
});

describe("FileStateStore", () => {
  it("round-trips topics", async () => {
    const t = await store.loadTopics();
    expect(t).toHaveLength(81);
    await store.saveTopics(t);
    expect(await store.loadTopics()).toEqual(t);
  });
  it("appends history in order", async () => {
    await store.appendHistory(hrec("b"));
    await store.appendHistory(hrec("a"));
    expect((await store.loadHistory()).map((r) => r.slug)).toEqual(["b", "a"]);
  });
  it("marks used with usedAt and rejected with reason", async () => {
    await store.markTopic("talk-to-pets-like-people", "used", { date: "2026-12-03" });
    await store.markTopic("why-people-ghost", "rejected", { reason: "retracted source" });
    const t = await store.loadTopics();
    const u = t.find((x) => x.slug === "talk-to-pets-like-people")!;
    expect(u.status).toBe("used");
    expect(u.usedAt).toBe("2026-12-03");
    const r = t.find((x) => x.slug === "why-people-ghost")!;
    expect(r.status).toBe("rejected");
    expect(r.rejectReason).toBe("retracted source");
  });
  it("records failures without changing status", async () => {
    await store.recordFailure("liking-gap", { date: "2026-12-03", reason: "loop" });
    await store.recordFailure("liking-gap", { date: "2026-12-04", reason: "loop2" });
    const t = (await store.loadTopics()).find((x) => x.slug === "liking-gap")!;
    expect(t.failedAttempts).toBe(2);
    expect(t.lastFailure).toEqual({ date: "2026-12-04", reason: "loop2" });
    expect(t.status).toBe("queued");
  });
  it("rejects invalid slugs and leaves no temp files", async () => {
    await expect(store.markTopic("../evil", "used", {})).rejects.toThrow();
    await store.appendHistory(hrec("a"));
    expect(readdirSync(dir).filter((f) => f.includes(".tmp-"))).toEqual([]);
  });
  it("rejects invalid persisted data on load", async () => {
    writeFileSync(path.join(dir, "history.json"), '{"version":1,"records":[{"bad":1}]}');
    await expect(store.loadHistory()).rejects.toThrow();
  });
  it("rejects a state dir outside repo root and tmpdir", () => {
    expect(() => new FileStateStore("/etc")).toThrow();
  });
  it("accepts the repo data dir", () => {
    expect(() => new FileStateStore(path.join(root, "data"))).not.toThrow();
  });
});
