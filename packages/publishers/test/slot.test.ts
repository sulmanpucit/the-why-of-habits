import { describe, expect, it } from "vitest";
import { nextSlot } from "../src/youtube/slot";

const n = (s: string, taken: string[] = []) => nextSlot(new Date(s), new Set(taken)).toISOString();

describe("nextSlot", () => {
  it("margin is strict", () => {
    expect(n("2026-12-14T22:44:59Z")).toBe("2026-12-14T23:00:00.000Z");
    expect(n("2026-12-14T22:45:00Z")).toBe("2026-12-15T23:00:00.000Z");
    expect(n("2026-12-14T23:00:00Z")).toBe("2026-12-15T23:00:00.000Z");
    expect(n("2026-12-14T23:01:00Z")).toBe("2026-12-15T23:00:00.000Z");
  });
  it("crosses the year boundary", () => {
    expect(n("2026-12-31T23:30:00Z")).toBe("2027-01-01T23:00:00.000Z");
  });
  it("skips taken dates", () => {
    expect(n("2026-12-15T06:00:00Z", ["2026-12-15"])).toBe("2026-12-16T23:00:00.000Z");
    expect(n("2026-12-15T06:00:00Z", ["2026-12-15", "2026-12-16"])).toBe("2026-12-17T23:00:00.000Z");
  });
  it("never returns a time within the margin", () => {
    for (let m = 0; m < 24 * 60; m += 7) {
      const now = new Date(Date.UTC(2026, 11, 14, 0, m));
      expect(nextSlot(now, new Set()).getTime()).toBeGreaterThan(now.getTime() + 15 * 60_000);
    }
  });
});
