import { describe, expect, it } from "vitest";
import { oembedOk, oembedStatus } from "../src/youtube/oembed";

describe("oembed", () => {
  it("builds the exact URL and returns the status", async () => {
    const urls: string[] = [];
    const f = async (u: string) => {
      urls.push(u);
      return { status: 404 };
    };
    expect(await oembedStatus("abc_DEF-123", f)).toBe(404);
    expect(urls).toEqual([
      "https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc_DEF-123&format=json",
    ]);
  });
  it("returns 0 on network error", async () => {
    expect(await oembedStatus("abc_DEF-123", async () => Promise.reject(new Error("x")))).toBe(0);
  });
  it("throws on invalid id before fetching", async () => {
    let called = false;
    const f = async () => {
      called = true;
      return { status: 200 };
    };
    await expect(oembedStatus("a/../b", f)).rejects.toThrow();
    expect(called).toBe(false);
  });
  it("oembedOk only for 200", async () => {
    expect(await oembedOk("abc_DEF-123", async () => ({ status: 200 }))).toBe(true);
    expect(await oembedOk("abc_DEF-123", async () => ({ status: 401 }))).toBe(false);
  });
});
