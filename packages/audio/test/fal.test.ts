import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FalElevenLabsProvider, synthesizeWithFallback } from "../src/index";
import type { TtsInput, TtsProvider, TtsResult } from "../src/types";

const chunks = JSON.parse(
  readFileSync(new URL("./fixtures/fal-timestamps.json", import.meta.url), "utf8"),
);
const MODEL = "fal-ai/elevenlabs/tts/eleven-v3";

const tmp = () => mkdtemp(path.join(os.tmpdir(), "pe-fal-"));

function fakeFetch(postStatus = 200, postBody?: unknown) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
    if (String(url).startsWith("https://fal.run/")) {
      if (postStatus !== 200) return new Response("upstream exploded ".repeat(50), { status: postStatus });
      return new Response(
        JSON.stringify(postBody ?? { audio: { url: "https://cdn.example/a.mp3" }, timestamps: chunks }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  });
}

const input = (outDir: string): TtsInput => ({
  text: "Why do some people always push their chair in before they leave a",
  voice: "Brian",
  rate: "n/a",
  outDir,
  model: MODEL,
  stability: 0.5,
});

describe("FalElevenLabsProvider", () => {
  it("posts to fal, downloads audio, writes narration.mp3 + words.json", async () => {
    const outDir = await tmp();
    const f = fakeFetch();
    const p = new FalElevenLabsProvider({ apiKey: "test-key", fetchImpl: f as unknown as typeof fetch, probe: async () => 10_000, retries: 0 });
    const res = await p.synthesize(input(outDir));

    const [url, init] = f.mock.calls[0];
    expect(url).toBe(`https://fal.run/${MODEL}`);
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Key test-key");
    expect(JSON.parse(String(init?.body))).toEqual({
      text: input(outDir).text,
      voice: "Brian",
      stability: 0.5,
      timestamps: true,
      apply_text_normalization: "auto",
    });
    expect(f.mock.calls[1][0]).toBe("https://cdn.example/a.mp3");

    expect([...(await readFile(path.join(outDir, "narration.mp3")))]).toEqual([1, 2, 3]);
    const w = JSON.parse(await readFile(path.join(outDir, "words.json"), "utf8"));
    expect(w).toMatchObject({ provider: "elevenlabs-fal", voice: "Brian", rate: "n/a", model: MODEL });
    expect(w.words[0]).toEqual({ text: "Why", startMs: 0, endMs: 160 });
    expect(res.provider).toBe("elevenlabs-fal");
    expect(res.model).toBe(MODEL);
    expect(res.audioDurationMs).toBe(10_000);
  });

  it("throws on non-2xx without leaking the key", async () => {
    const p = new FalElevenLabsProvider({ apiKey: "test-key", fetchImpl: fakeFetch(500) as unknown as typeof fetch, probe: async () => 1, retries: 0 });
    const err = await p.synthesize(input(await tmp())).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/fal 500/);
    expect((err as Error).message).not.toContain("test-key");
    expect((err as Error).message.length).toBeLessThan(400);
  });

  it("rejects responses without audio url or timestamps", async () => {
    const p = new FalElevenLabsProvider({ apiKey: "test-key", fetchImpl: fakeFetch(200, { audio: {}, timestamps: [] }) as unknown as typeof fetch, probe: async () => 1, retries: 0 });
    await expect(p.synthesize(input(await tmp()))).rejects.toThrow(/audio\.url|timestamps/);
  });

  it("throws immediately with no api key", async () => {
    const f = fakeFetch();
    const p = new FalElevenLabsProvider({ apiKey: "", fetchImpl: f as unknown as typeof fetch });
    await expect(p.synthesize(input(await tmp()))).rejects.toThrow(/FAL_KEY not set/);
    expect(f).not.toHaveBeenCalled();
  });
});

function fakeEdge(): TtsProvider & { calls: TtsInput[] } {
  const calls: TtsInput[] = [];
  return {
    name: "edge",
    calls,
    async synthesize(i: TtsInput): Promise<TtsResult> {
      calls.push(i);
      const words = [{ text: "hi", startMs: 0, endMs: 100 }];
      const wordsPath = path.join(i.outDir, "words.json");
      await writeFile(wordsPath, JSON.stringify({ provider: "edge", voice: i.voice, rate: i.rate, words }));
      return { audioPath: path.join(i.outDir, "narration.mp3"), wordsPath, audioDurationMs: 100, words, provider: "edge", voice: i.voice, rate: i.rate };
    },
  };
}

const tts = { provider: "elevenlabs-fal" as const, voice: "Brian", model: MODEL, stability: 0.5 };
const edgeCfg = { voice: "en-GB-RyanNeural", rate: "+12%" };

describe("synthesizeWithFallback", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("falls back to edge without touching the network when FAL_KEY is missing", async () => {
    const net = vi.fn(() => {
      throw new Error("network must not be used");
    });
    vi.stubGlobal("fetch", net);
    const outDir = await tmp();
    const edge = fakeEdge();
    const log = vi.fn();
    const res = await synthesizeWithFallback({ text: "hi", outDir, tts, edge: edgeCfg, env: {}, providers: { edge }, log });
    expect(net).not.toHaveBeenCalled();
    expect(res.provider).toBe("edge");
    expect(res.fallbackFrom).toBe("elevenlabs-fal");
    expect(res.fallbackReason).toMatch(/FAL_KEY/);
    expect(edge.calls[0]).toMatchObject({ voice: "en-GB-RyanNeural", rate: "+12%" });
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/falling back to edge/));
    const w = JSON.parse(await readFile(path.join(outDir, "words.json"), "utf8"));
    expect(w).toMatchObject({ provider: "edge", fallbackFrom: "elevenlabs-fal", fallbackReason: "FAL_KEY not set" });
  });

  it("falls back to edge when the fal provider throws", async () => {
    const outDir = await tmp();
    const fal: TtsProvider = { name: "elevenlabs-fal", synthesize: async () => { throw new Error("fal 503: busy"); } };
    const res = await synthesizeWithFallback({ text: "hi", outDir, tts, edge: edgeCfg, env: { FAL_KEY: "test-key" }, providers: { fal, edge: fakeEdge() }, log: () => {} });
    expect(res.provider).toBe("edge");
    expect(res.fallbackReason).toBe("fal 503: busy");
  });

  it("uses fal when it succeeds", async () => {
    const outDir = await tmp();
    const ok: TtsResult = { audioPath: "a", wordsPath: "w", audioDurationMs: 1, words: [], provider: "elevenlabs-fal", voice: "Brian", rate: "n/a", model: MODEL };
    const fal: TtsProvider = { name: "elevenlabs-fal", synthesize: vi.fn(async () => ok) };
    const edge = fakeEdge();
    const res = await synthesizeWithFallback({ text: "hi", outDir, tts, edge: edgeCfg, env: { FAL_KEY: "test-key" }, providers: { fal, edge }, log: () => {} });
    expect(res).toBe(ok);
    expect(fal.synthesize).toHaveBeenCalledWith(expect.objectContaining({ voice: "Brian", model: MODEL, stability: 0.5 }));
    expect(edge.calls).toHaveLength(0);
  });

  it("goes straight to edge when tts.provider is edge or TTS_PROVIDER=edge", async () => {
    for (const [cfg, env] of [
      [{ ...tts, provider: "edge" as const }, { FAL_KEY: "test-key" }],
      [tts, { FAL_KEY: "test-key", TTS_PROVIDER: "edge" }],
    ] as const) {
      const fal: TtsProvider = { name: "elevenlabs-fal", synthesize: vi.fn() };
      const res = await synthesizeWithFallback({ text: "hi", outDir: await tmp(), tts: cfg, edge: edgeCfg, env, providers: { fal, edge: fakeEdge() }, log: () => {} });
      expect(res.provider).toBe("edge");
      expect(res.fallbackFrom).toBeUndefined();
      expect(fal.synthesize).not.toHaveBeenCalled();
    }
  });
});
