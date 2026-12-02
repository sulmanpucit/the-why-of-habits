import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  buildCaptionPages,
  captionBlockRect,
  fitFontSize,
  rectWithinSafeZone,
  rectWithinCaptionBand,
  CAPTION_BOX,
  restoreDisplayWords,
  buildVideoProps,
  ScriptSchema,
  WordsFileSchema,
} from "../src/index";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const load = (name: string) => {
  const dir = path.join(root, "fixtures", name);
  const script = ScriptSchema.parse(JSON.parse(readFileSync(path.join(dir, "script.json"), "utf8")));
  const words = WordsFileSchema.parse(JSON.parse(readFileSync(path.join(dir, "words.json"), "utf8"))).words;
  return buildVideoProps(script, words, words[words.length - 1].endMs + 200);
};

describe("restoreDisplayWords", () => {
  it("restores punctuation when normalized text matches", () => {
    const r = restoreDisplayWords(["chair?", "in"], [{ text: "chair" }, { text: "in" }]);
    expect(r.texts).toEqual(["chair?", "in"]);
    expect(r.warning).toBe(false);
  });
  it("falls back with warning on count mismatch", () => {
    const r = restoreDisplayWords(["a", "b", "c"], [{ text: "a" }, { text: "b" }]);
    expect(r.texts).toEqual(["a", "b"]);
    expect(r.warning).toBe(true);
  });
});

describe("buildCaptionPages", () => {
  it("splits a 5-token page into pages of at most 3 with contiguous times", () => {
    const caps = ["a", "b", "c", "d", "e"].map((t, i) => ({
      text: i === 0 ? t : ` ${t}`,
      startMs: i * 100,
      endMs: i * 100 + 100,
      timestampMs: i * 100,
      confidence: null,
    }));
    const pages = buildCaptionPages(caps, { combineMs: 600, maxWords: 3 });
    expect(pages.length).toBe(2);
    expect(pages.every((p) => p.tokens.length >= 1 && p.tokens.length <= 3)).toBe(true);
    expect(pages[0].startMs + pages[0].durationMs).toBe(pages[1].startMs);
  });

  for (const name of ["short45", "short75"]) {
    it(`${name}: 1-3 tokens per page, within SAFE_ZONE`, () => {
      const props = load(name);
      expect(props.captionPages.length).toBeGreaterThan(10);
      for (const p of props.captionPages) {
        expect(p.tokens.length).toBeGreaterThanOrEqual(1);
        expect(p.tokens.length).toBeLessThanOrEqual(3);
        expect(p.fontSize).toBeGreaterThanOrEqual(64);
        expect(p.fontSize).toBeLessThanOrEqual(104);
        const r = captionBlockRect(p.fontSize, 1);
        expect(rectWithinSafeZone(r)).toBe(true);
        expect(rectWithinCaptionBand(r)).toBe(true);
        expect(r.top).toBeGreaterThanOrEqual(210);
        expect(r.bottom).toBeLessThanOrEqual(640);
        expect(p.text.includes("\n")).toBe(false);
      }
    });

    it(`${name}: caption paging is deterministic`, () => {
      const a = load(name);
      const b = buildCaptionPages(a.captions);
      expect(buildCaptionPages(a.captions)).toEqual(b);
      expect(b).toEqual(a.captionPages);
    });
  }
});

describe("CAPTION_BOX", () => {
  it("sits in the upper third", () => {
    expect(CAPTION_BOX.top).toBe(210);
    expect(CAPTION_BOX.bottom).toBe(640);
    expect(CAPTION_BOX.centerY).toBe(420);
  });
});

describe("fitFontSize", () => {
  it("returns 104 for short text", () => expect(fitFontSize("why")).toBe(104));
  it("shrinks long text within bounds", () => {
    const t = "Dunning-Kruger effect";
    const s = fitFontSize(t);
    expect(s).toBeGreaterThanOrEqual(64);
    expect(s).toBeLessThanOrEqual(104);
    expect(s).toBeLessThan(104);
  });
});
