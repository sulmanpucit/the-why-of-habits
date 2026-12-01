import { afterEach, describe, expect, it } from "vitest";
import { EdgeTtsProvider, getTtsProvider, type TtsProvider } from "../src/index";

describe("getTtsProvider", () => {
  afterEach(() => {
    delete process.env.TTS_PROVIDER;
  });

  it("returns edge provider by name", () => {
    expect(getTtsProvider("edge").name).toBe("edge");
  });

  it("defaults to edge when TTS_PROVIDER unset", () => {
    delete process.env.TTS_PROVIDER;
    expect(getTtsProvider().name).toBe("edge");
  });

  it("throws on unknown provider", () => {
    expect(() => getTtsProvider("nope")).toThrow(/Unknown TTS provider/);
  });

  it("EdgeTtsProvider satisfies TtsProvider", () => {
    const p: TtsProvider = new EdgeTtsProvider();
    expect(p.name).toBe("edge");
  });
});
