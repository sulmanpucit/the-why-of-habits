import { describe, expect, it } from "vitest";
import { assertScheduled, buildInsertRequest, scheduleVideo, waitForUploadSettled } from "../src/youtube/schedule";

const PA = "2026-12-14T23:00:00.000Z";

describe("buildInsertRequest", () => {
  it("sends the agreed defaults and AI disclosure", () => {
    const r = buildInsertRequest({ title: "T", description: "D", tags: ["a", "pe-2026-12-14"], publishAt: PA });
    expect(r.part).toEqual(["snippet", "status"]);
    expect(r.notifySubscribers).toBe(true);
    expect(r.requestBody?.snippet).toEqual({
      title: "T",
      description: "D",
      tags: ["a", "pe-2026-12-14"],
      categoryId: "27",
      defaultLanguage: "en",
      defaultAudioLanguage: "en",
    });
    expect(r.requestBody?.status).toEqual({
      privacyStatus: "private",
      publishAt: PA,
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: true,
    });
  });
});

describe("scheduleVideo", () => {
  const file = new URL(import.meta.url).pathname;
  it("disables retry and returns the id", async () => {
    let second: unknown;
    const yt = {
      videos: {
        insert: async (_p: unknown, o: unknown) => {
          second = o;
          return { data: { id: "v1" } };
        },
      },
    };
    expect(await scheduleVideo(yt as never, { title: "T", description: "D", tags: [], publishAt: PA, file })).toEqual({
      id: "v1",
    });
    expect(second).toMatchObject({ retry: false, retryConfig: { retry: 0 } });
  });
  it("throws without an id", async () => {
    const yt = { videos: { insert: async () => ({ data: {} }) } };
    await expect(
      scheduleVideo(yt as never, { title: "T", description: "D", tags: [], publishAt: PA, file }),
    ).rejects.toThrow("upload returned no video id");
  });
});

describe("assertScheduled", () => {
  const good = { uploadStatus: "processed", privacyStatus: "private", publishAt: PA };
  it("accepts processed and uploaded", () => {
    expect(assertScheduled(good, PA)).toEqual({ ok: true, reasons: [] });
    expect(assertScheduled({ ...good, uploadStatus: "uploaded", publishAt: "2026-12-14T23:00:00Z" }, PA).ok).toBe(true);
  });
  it("reports problems", () => {
    expect(assertScheduled({ ...good, privacyStatus: "public" }, PA).reasons).toContain("privacyStatus=public");
    expect(assertScheduled({ ...good, rejectionReason: "duplicate" }, PA).reasons).toContain("rejectionReason=duplicate");
    expect(assertScheduled({ ...good, failureReason: "codec" }, PA).reasons).toContain("failureReason=codec");
    expect(assertScheduled({ ...good, publishAt: "2026-12-15T23:00:00.000Z" }, PA).ok).toBe(false);
    expect(assertScheduled({ ...good, uploadStatus: "deleted" }, PA).reasons).toContain("uploadStatus=deleted");
  });
});

describe("waitForUploadSettled", () => {
  const fake = (statuses: string[]) => {
    let n = 0;
    return {
      videos: {
        list: async () => ({
          data: { items: [{ status: { uploadStatus: statuses[Math.min(n++, statuses.length - 1)] } }] },
        }),
      },
    } as never;
  };
  it("returns on terminal status", async () => {
    for (const t of ["processed", "rejected", "failed"]) {
      const s = await waitForUploadSettled(fake(["uploaded", t]), "x", { pollMs: 1, timeoutMs: 5000 });
      expect(s.uploadStatus).toBe(t);
    }
  });
  it("returns last status at timeout", async () => {
    const s = await waitForUploadSettled(fake(["uploaded"]), "x", { pollMs: 1, timeoutMs: 5 });
    expect(s.uploadStatus).toBe("uploaded");
  });
});
