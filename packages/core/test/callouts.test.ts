import { describe, it, expect } from "vitest";
import { formatCount } from "../src/index";

describe("formatCount", () => {
  it("groups thousands", () => expect(formatCount(2000, {})).toBe("2,000"));
  it("adds suffix", () => expect(formatCount(73, { suffix: "%" })).toBe("73%"));
  it("adds prefix", () => expect(formatCount(20, { prefix: "~" })).toBe("~20"));
  it("groups millions", () => expect(formatCount(1234567, {})).toBe("1,234,567"));
  it("formats zero with suffix", () => expect(formatCount(0, { suffix: "%" })).toBe("0%"));
  it("honours decimals", () => expect(formatCount(3.46, { decimals: 1 })).toBe("3.5"));
  it("rounds before grouping", () => expect(formatCount(999.6, {})).toBe("1,000"));
  it("groups integer part only with decimals", () => expect(formatCount(12345.67, { decimals: 2 })).toBe("12,345.67"));
});
