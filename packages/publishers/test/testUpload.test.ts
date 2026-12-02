import { describe, expect, it } from "vitest";
import { anonymousWatchOk, assertPublic, waitForProcessed } from "../src/youtube/testUpload";

function fakeYt(statuses: string[]) {
  let n = 0;
  const calls = { n: 0 };
  const yt = {
    videos: {
      list: async () => {
        calls.n++;
        const uploadStatus = statuses[Math.min(n++, statuses.length - 1)];
        return { data: { items: [{ status: { uploadStatus, privacyStatus: "public" } }] } };
      },
    },
  };
  return { yt: yt as never, calls };
}

describe("assertPublic", () => {
  it("passes for public+processed", () => {
    expect(assertPublic({ privacyStatus: "public", uploadStatus: "processed" })).toEqual({ ok: true, reasons: [] });
  });
  it("fails for private", () => {
    const r = assertPublic({ privacyStatus: "private", uploadStatus: "processed" });
    expect(r.ok).toBe(false);
    expect(r.reasons).toContain("privacyStatus=private");
  });
  it("fails on rejection", () => {
    const r = assertPublic({ privacyStatus: "public", uploadStatus: "rejected", rejectionReason: "duplicate" });
    expect(r.ok).toBe(false);
    expect(r.reasons).toContain("rejectionReason=duplicate");
  });
});

describe("waitForProcessed", () => {
  it("resolves after 3 calls", async () => {
    const { yt, calls } = fakeYt(["uploaded", "uploaded", "processed"]);
    const s = await waitForProcessed(yt, "x", { pollMs: 1, timeoutMs: 5000 });
    expect(s.uploadStatus).toBe("processed");
    expect(calls.n).toBe(3);
  });
  it("times out", async () => {
    const { yt } = fakeYt(["uploaded"]);
    await expect(waitForProcessed(yt, "x", { pollMs: 1, timeoutMs: 1 })).rejects.toThrow("timeout");
  });
});

describe("anonymousWatchOk", () => {
  it("true on 200, false on 404", async () => {
    expect(await anonymousWatchOk("a", (async () => ({ status: 200 })) as never)).toBe(true);
    expect(await anonymousWatchOk("a", (async () => ({ status: 404 })) as never)).toBe(false);
  });
});
