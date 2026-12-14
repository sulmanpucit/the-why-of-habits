// verify-public: API privacyStatus AND oEmbed both required (PUB-01, D-04). Fakes only, no network.
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OpsResultSchema } from "@pe/core";
import type { LedgerEntry } from "@pe/core";
import { readLedger, readManifest, writeLedger, writeManifest } from "@pe/state";
import { runVerify } from "../src/commands/verify-public";

const SLOT_DATE = "2026-12-14";
const RUN_DATE = "2026-12-13";
const VID = "vid_ABC1234";

function setup() {
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-ver-state-"));
  const resultPath = path.join(mkdtempSync(path.join(tmpdir(), "pe-ver-res-")), "verify.json");
  return { stateDir, resultPath };
}

async function seed(stateDir: string, state: LedgerEntry["state"]) {
  await writeLedger(stateDir, {
    version: 1,
    date: RUN_DATE,
    slug: "s",
    tag: `pe-${RUN_DATE}`,
    state,
    slot: `${SLOT_DATE}T23:00:00.000Z`,
    videoId: VID,
    attempts: [],
  });
  await writeManifest(stateDir, {
    version: 1,
    date: RUN_DATE,
    mode: "live",
    status: "scheduled",
    topicAttempts: [],
    cleared: true,
    slug: "s",
    updatedAt: "2026-12-13T06:00:00.000Z",
  });
}

function fakeYt(privacies: Array<string | null>) {
  let calls = 0;
  return {
    calls: () => calls,
    yt: {
      videos: {
        list: async () => {
          const p = privacies[Math.min(calls, privacies.length - 1)];
          calls++;
          return { data: { items: p === null ? [] : [{ status: { privacyStatus: p } }] } };
        },
      },
    },
  };
}

function deps(stateDir: string, yt: any, oembed: number[]) {
  let t = Date.parse("2026-12-14T23:31:00Z");
  let i = 0;
  return {
    yt,
    fetchFn: async () => ({ status: oembed[Math.min(i++, oembed.length - 1)] }),
    persist: async (_m: string, mutate: (d: string) => Promise<void>) => mutate(stateDir),
    sleep: async (ms: number) => {
      t += ms;
    },
    now: () => new Date(t),
  };
}

const opts = (s: ReturnType<typeof setup>) => ({
  slotDate: SLOT_DATE,
  stateDir: s.stateDir,
  resultPath: s.resultPath,
  pollMs: 60_000,
  timeoutMs: 300_000,
});

describe("runVerify", () => {
  it("no ledger entry -> no-video, exit 0, no API calls", async () => {
    const s = setup();
    const f = fakeYt(["public"]);
    const r = await runVerify(opts(s), deps(s.stateDir, f.yt, [200]));
    expect(r).toEqual({ exitCode: 0, outcome: "no-video" });
    expect(f.calls()).toBe(0);
    expect(OpsResultSchema.parse(JSON.parse(readFileSync(s.resultPath, "utf8"))).job).toBe("verify");
  });

  it("already verified -> already-verified", async () => {
    const s = setup();
    await seed(s.stateDir, "verified-public");
    const f = fakeYt(["public"]);
    const r = await runVerify(opts(s), deps(s.stateDir, f.yt, [200]));
    expect(r).toEqual({ exitCode: 0, outcome: "already-verified" });
    expect(f.calls()).toBe(0);
  });

  it("private then public + 200 -> verified, ledger and manifest updated", async () => {
    const s = setup();
    await seed(s.stateDir, "scheduled");
    const f = fakeYt(["private", "public"]);
    const r = await runVerify(opts(s), deps(s.stateDir, f.yt, [401, 200]));
    expect(r).toEqual({ exitCode: 0, outcome: "verified" });
    const e = await readLedger(s.stateDir, RUN_DATE);
    expect(e?.state).toBe("verified-public");
    expect(e?.privacyStatus).toBe("public");
    expect(e?.oembedStatus).toBe(200);
    expect(e?.verifiedAt).toBeTruthy();
    expect((await readManifest(s.stateDir, RUN_DATE))?.status).toBe("verified-public");
    expect(OpsResultSchema.parse(JSON.parse(readFileSync(s.resultPath, "utf8"))).exitCode).toBe(0);
  });

  it("API public but oEmbed 401 until timeout -> not-public, exit 18, ledger stays scheduled", async () => {
    const s = setup();
    await seed(s.stateDir, "scheduled");
    const f = fakeYt(["public"]);
    const r = await runVerify(opts(s), deps(s.stateDir, f.yt, [401]));
    expect(r).toEqual({ exitCode: 18, outcome: "not-public" });
    const e = await readLedger(s.stateDir, RUN_DATE);
    expect(e?.state).toBe("scheduled");
    expect(e?.oembedStatus).toBe(401);
    expect(JSON.parse(readFileSync(s.resultPath, "utf8")).reason).toContain("oembed=401");
  });

  it("oEmbed 200 but unlisted -> not-public, exit 18", async () => {
    const s = setup();
    await seed(s.stateDir, "scheduled");
    const f = fakeYt(["unlisted"]);
    const r = await runVerify(opts(s), deps(s.stateDir, f.yt, [200]));
    expect(r).toEqual({ exitCode: 18, outcome: "not-public" });
    expect((await readLedger(s.stateDir, RUN_DATE))?.state).toBe("scheduled");
  });

  it("no items -> not-found immediately, exit 18", async () => {
    const s = setup();
    await seed(s.stateDir, "scheduled");
    const f = fakeYt([null]);
    const r = await runVerify(opts(s), deps(s.stateDir, f.yt, [200]));
    expect(r).toEqual({ exitCode: 18, outcome: "not-found" });
    expect(f.calls()).toBe(1);
  });
});
