// publish: scheduled, idempotent upload with reconcile-before-retry (PUB-01, OPS-03, D-01..D-10). Fakes only, no network.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { LedgerEntrySchema, OpsResultSchema } from "@pe/core";
import type { HistoryRecord, LedgerEntry } from "@pe/core";
import { FileStateStore, readLedger, readManifest, writeLedger, writeManifest } from "@pe/state";
import { runPublish } from "../src/commands/publish";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const SLUG = "pushing-your-chair-in";
const DATE = "2026-12-14";
const TAG = `pe-${DATE}`;
const TITLE = "Why do people push their chair in?";

const hrec: HistoryRecord = {
  runId: "run-1",
  date: DATE,
  slug: SLUG,
  conceptKey: SLUG,
  concept: "c",
  series: "s",
  family: null,
  mode: "dry",
  cleared: true,
  archetype: "a",
  hookPattern: "h",
  layout: "l",
  beatTypes: [],
  pacingBeats: 5,
  loop: true,
  musicTrack: "m",
  voice: "v",
  provider: "p",
  scriptText: "t",
};

function setup(metaOver: Record<string, unknown> = {}) {
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-pub-state-"));
  const inDir = mkdtempSync(path.join(tmpdir(), "pe-pub-in-"));
  const resultPath = path.join(mkdtempSync(path.join(tmpdir(), "pe-pub-res-")), "publish.json");
  const chair = JSON.parse(readFileSync(path.join(ROOT, "data/topics.json"), "utf8")).topics.find(
    (t: { slug: string }) => t.slug === SLUG,
  );
  writeFileSync(
    path.join(stateDir, "topics.json"),
    JSON.stringify({ version: 1, topics: [{ ...chair, status: "queued" }] }),
  );
  writeFileSync(path.join(stateDir, "history.json"), JSON.stringify({ version: 1, records: [] }));
  writeFileSync(
    path.join(inDir, "metadata.json"),
    JSON.stringify({ title: TITLE, description: "desc", hashtags: ["#psychology", "#habits"], ...metaOver }),
  );
  writeFileSync(
    path.join(inDir, "success-record.json"),
    JSON.stringify({ kind: "success", slug: SLUG, date: DATE, historyRecord: hrec }),
  );
  writeFileSync(path.join(inDir, "video.mp4"), "x");
  return { stateDir, inDir, resultPath };
}

async function seedManifest(stateDir: string) {
  await writeManifest(stateDir, {
    version: 1,
    date: DATE,
    mode: "live",
    status: "rendered",
    topicAttempts: [],
    cleared: true,
    slug: SLUG,
    updatedAt: "2026-12-14T06:00:00.000Z",
  });
}

interface FakeOpts {
  insertErrors?: (Error | null)[];
  preExisting?: { id: string; tags: string[]; title?: string; publishAt?: string };
  statusOverride?: Record<string, unknown>;
}

function fakeYt(o: FakeOpts = {}) {
  const log: string[] = [];
  const videos = new Map<string, { tags: string[]; title: string; publishAt: string }>();
  if (o.preExisting)
    videos.set(o.preExisting.id, {
      tags: o.preExisting.tags,
      title: o.preExisting.title ?? "other",
      publishAt: o.preExisting.publishAt ?? "2026-12-14T23:00:00.000Z",
    });
  let inserts = 0;
  const insertBodies: any[] = [];
  const yt = {
    channels: {
      list: async () => {
        log.push("reconcile");
        return { data: { items: [{ contentDetails: { relatedPlaylists: { uploads: "UU" } } }] } };
      },
    },
    playlistItems: {
      list: async () => ({ data: { items: [...videos.keys()].map((id) => ({ contentDetails: { videoId: id } })) } }),
    },
    search: { list: async () => ({ data: { items: [] } }) },
    videos: {
      insert: async (p: any) => {
        log.push("insert");
        insertBodies.push(p);
        const err = o.insertErrors?.[inserts];
        inserts++;
        if (err) throw err;
        const id = `vid${inserts}`;
        videos.set(id, {
          tags: p.requestBody.snippet.tags,
          title: p.requestBody.snippet.title,
          publishAt: p.requestBody.status.publishAt,
        });
        return { data: { id } };
      },
      list: async (p: { id: string[] }) => ({
        data: {
          items: p.id.map((id) => {
            const v = videos.get(id)!;
            return {
              id,
              snippet: { tags: v.tags, title: v.title },
              status: {
                uploadStatus: "processed",
                privacyStatus: "private",
                publishAt: v.publishAt,
                ...(o.statusOverride ?? {}),
              },
            };
          }),
        },
      }),
    },
  };
  return { yt: yt as never, log, insertBodies, inserts: () => inserts };
}

function deps(stateDir: string, fake: ReturnType<typeof fakeYt>, nowIso = "2026-12-14T07:00:00.000Z") {
  const sleeps: number[] = [];
  const persists: string[] = [];
  return {
    sleeps,
    persists,
    deps: {
      yt: fake.yt,
      persist: async (msg: string, mutate: (d: string) => Promise<void>) => {
        persists.push(msg);
        fake.log.push(`persist:${msg}`);
        await mutate(stateDir);
      },
      now: () => new Date(nowIso),
      sleep: async (ms: number) => {
        sleeps.push(ms);
      },
    },
  };
}

const envKeep = process.env.YT_REFRESH_TOKEN;
afterEach(() => {
  if (envKeep === undefined) delete process.env.YT_REFRESH_TOKEN;
  else process.env.YT_REFRESH_TOKEN = envKeep;
});

describe("publish", () => {
  it("T1 fresh upload: attempting marker before insert, receipt records success", async () => {
    const s = setup();
    await seedManifest(s.stateDir);
    const fake = fakeYt();
    const d = deps(s.stateDir, fake);
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, d.deps);
    expect(res).toMatchObject({ exitCode: 0, outcome: "uploaded", videoId: "vid1", slot: "2026-12-14T23:00:00.000Z" });
    expect(fake.inserts()).toBe(1);
    const order = fake.log.filter((l) => l === "insert" || l.startsWith("persist:"));
    expect(order.indexOf("persist:state: publish attempting 2026-12-14")).toBeLessThan(order.indexOf("insert"));
    const body = fake.insertBodies[0];
    expect(body.requestBody.status.publishAt).toBe("2026-12-14T23:00:00.000Z");
    expect(body.requestBody.status.containsSyntheticMedia).toBe(true);
    expect(body.requestBody.snippet.tags).toEqual(["psychology", "habits", TAG]);
    const ledger = await readLedger(s.stateDir, DATE);
    expect(ledger).toMatchObject({ state: "scheduled", videoId: "vid1", publishAt: "2026-12-14T23:00:00.000Z" });
    expect(ledger?.assert?.ok).toBe(true);
    const store = new FileStateStore(s.stateDir);
    expect((await store.loadTopics())[0].status).toBe("used");
    const hist = await store.loadHistory();
    expect(hist).toHaveLength(1);
    expect(hist[0].mode).toBe("published");
    expect((await readManifest(s.stateDir, DATE))?.status).toBe("scheduled");
    expect(OpsResultSchema.parse(JSON.parse(readFileSync(s.resultPath, "utf8")))).toMatchObject({
      job: "publish",
      exitCode: 0,
    });
  });

  it("T2 re-run does nothing", async () => {
    const s = setup();
    await seedManifest(s.stateDir);
    const f1 = fakeYt();
    await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, f1).deps);
    const f2 = fakeYt();
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, f2).deps);
    expect(res).toMatchObject({ exitCode: 0, outcome: "already-done", videoId: "vid1" });
    expect(f2.log).toEqual([]);
    expect(await new FileStateStore(s.stateDir).loadHistory()).toHaveLength(1);
  });

  it("T3 crash recovery reconciles instead of inserting", async () => {
    const s = setup();
    await seedManifest(s.stateDir);
    const seeded: LedgerEntry = LedgerEntrySchema.parse({
      version: 1,
      date: DATE,
      slug: SLUG,
      tag: TAG,
      slot: "2026-12-14T23:00:00.000Z",
      state: "attempting",
      attempts: [{ at: "2026-12-14T06:00:00.000Z", attemptNo: 1, outcome: "started" }],
    });
    await writeLedger(s.stateDir, seeded);
    const fake = fakeYt({ preExisting: { id: "found1", tags: [TAG] } });
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, fake).deps);
    expect(fake.inserts()).toBe(0);
    expect(res).toMatchObject({ exitCode: 0, outcome: "reconciled", videoId: "found1" });
    expect(await readLedger(s.stateDir, DATE)).toMatchObject({ state: "scheduled", videoId: "found1" });
    expect(await new FileStateStore(s.stateDir).loadHistory()).toHaveLength(1);
  });

  it("T4 transient insert errors: 3 inserts, reconcile before each, backoff", async () => {
    const s = setup();
    await seedManifest(s.stateDir);
    const fake = fakeYt({ insertErrors: [new Error("boom1"), new Error("boom2"), null] });
    const d = deps(s.stateDir, fake);
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, d.deps);
    expect(res.exitCode).toBe(0);
    expect(fake.inserts()).toBe(3);
    expect(fake.log.filter((l) => l === "reconcile")).toHaveLength(3);
    expect(fake.log.filter((l) => l === "reconcile" || l === "insert")).toEqual([
      "reconcile", "insert", "reconcile", "insert", "reconcile", "insert",
    ]);
    expect(d.sleeps).toEqual([30000, 120000]);
    expect(await new FileStateStore(s.stateDir).loadHistory()).toHaveLength(1);
  });

  it("T5 insert always fails: exit 17, ledger failed, topic untouched", async () => {
    const s = setup();
    await seedManifest(s.stateDir);
    const fake = fakeYt({ insertErrors: [new Error("a"), new Error("b"), new Error("c")] });
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, fake).deps);
    expect(res.exitCode).toBe(17);
    expect(fake.inserts()).toBe(3);
    const ledger = await readLedger(s.stateDir, DATE);
    expect(ledger?.state).toBe("failed");
    expect(ledger?.attempts.filter((a) => a.outcome === "error")).toHaveLength(3);
    const store = new FileStateStore(s.stateDir);
    expect((await store.loadTopics())[0].status).toBe("queued");
    expect(await store.loadHistory()).toHaveLength(0);
  });

  it("T6 failed acceptance: exit 17, topic untouched", async () => {
    const s = setup();
    await seedManifest(s.stateDir);
    const fake = fakeYt({ statusOverride: { rejectionReason: "duplicate", uploadStatus: "rejected" } });
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, fake).deps);
    expect(res.exitCode).toBe(17);
    const ledger = await readLedger(s.stateDir, DATE);
    expect(ledger?.state).toBe("failed");
    expect(ledger?.assert?.reasons).toContain("rejectionReason=duplicate");
    expect((await new FileStateStore(s.stateDir).loadTopics())[0].status).toBe("queued");
  });

  it("T7 late approval takes the next day; held slots are skipped", async () => {
    const s = setup();
    const f1 = fakeYt();
    const r1 = await runPublish(
      { date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath },
      deps(s.stateDir, f1, "2026-12-14T23:10:00.000Z").deps,
    );
    expect(r1.slot).toBe("2026-12-15T23:00:00.000Z");

    const s2 = setup();
    await writeLedger(
      s2.stateDir,
      LedgerEntrySchema.parse({
        version: 1,
        date: "2026-12-13",
        slug: "other",
        tag: "pe-2026-12-13",
        slot: "2026-12-15T23:00:00.000Z",
        state: "scheduled",
        videoId: "old",
        attempts: [],
      }),
    );
    const f2 = fakeYt();
    const r2 = await runPublish(
      { date: DATE, inDir: s2.inDir, stateDir: s2.stateDir, resultPath: s2.resultPath },
      deps(s2.stateDir, f2, "2026-12-14T23:10:00.000Z").deps,
    );
    expect(r2.slot).toBe("2026-12-16T23:00:00.000Z");
  });

  it("T8 invalid metadata exits 17 before any API call", async () => {
    const s = setup({ title: "x".repeat(101) });
    const fake = fakeYt();
    const res = await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, fake).deps);
    expect(res.exitCode).toBe(17);
    expect(fake.log).toEqual([]);
  });

  it("T9 secrets in errors are redacted", async () => {
    process.env.YT_REFRESH_TOKEN = "1//super-secret-refresh-token";
    const s = setup();
    await seedManifest(s.stateDir);
    const err = new Error(`bad request token=${process.env.YT_REFRESH_TOKEN}`);
    const fake = fakeYt({ insertErrors: [err, err, err] });
    await runPublish({ date: DATE, inDir: s.inDir, stateDir: s.stateDir, resultPath: s.resultPath }, deps(s.stateDir, fake).deps);
    const raw = readFileSync(path.join(s.stateDir, "ledger", `${DATE}.json`), "utf8");
    expect(raw).not.toContain("super-secret-refresh-token");
    expect(raw).toContain("***");
    expect(readFileSync(s.resultPath, "utf8")).not.toContain("super-secret-refresh-token");
  });
});
