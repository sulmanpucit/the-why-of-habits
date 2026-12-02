import { afterEach, describe, expect, it } from "vitest";
import { EdgeTtsProvider, FalElevenLabsProvider, getTtsProvider, type TtsProvider } from "../src/index";

describe("getTtsProvider", () => {
  afterEach(() => {
    delete process.env.TTS_PROVIDER;
  });

  it("returns edge provider by name", () => {
    expect(getTtsProvider("edge").name).toBe("edge");
  });

  it("returns elevenlabs-fal provider by name", () => {
    expect(getTtsProvider("elevenlabs-fal").name).toBe("elevenlabs-fal");
  });

  it("defaults to elevenlabs-fal when TTS_PROVIDER unset", () => {
    delete process.env.TTS_PROVIDER;
    expect(getTtsProvider().name).toBe("elevenlabs-fal");
  });

  it("honours TTS_PROVIDER=edge", () => {
    process.env.TTS_PROVIDER = "edge";
    expect(getTtsProvider().name).toBe("edge");
  });

  it("throws on unknown provider", () => {
    expect(() => getTtsProvider("nope")).toThrow(/Unknown TTS provider/);
  });

  it("EdgeTtsProvider satisfies TtsProvider", () => {
    const p: TtsProvider = new EdgeTtsProvider();
    expect(p.name).toBe("edge");
  });

  it("FalElevenLabsProvider satisfies TtsProvider", () => {
    const p: TtsProvider = new FalElevenLabsProvider({ apiKey: "x" });
    expect(p.name).toBe("elevenlabs-fal");
  });
});
