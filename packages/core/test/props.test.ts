import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ScriptSchema, VideoPropsSchema, WordsFileSchema, buildVideoProps } from "../src/index";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

describe("VideoPropsSchema", () => {
  const dir = path.join(root, "fixtures", "short45");
  const script = ScriptSchema.parse(JSON.parse(readFileSync(path.join(dir, "script.json"), "utf8")));
  const words = WordsFileSchema.parse(JSON.parse(readFileSync(path.join(dir, "words.json"), "utf8"))).words;
  const props = buildVideoProps(script, words, 43000);

  it("accepts built props", () => expect(() => VideoPropsSchema.parse(props)).not.toThrow());
  it("rejects non-hex accent", () => {
    expect(() => VideoPropsSchema.parse({ ...props, accent: "yellow" })).toThrow();
    expect(() => VideoPropsSchema.parse({ ...props, accent: "#FFF" })).toThrow();
  });
  it("embeds restored punctuation in captions", () => {
    expect(props.captions.some((c) => c.text.includes("?"))).toBe(true);
  });
  it("accepts both fixture scripts (icon whitelist)", () => {
    const s75 = JSON.parse(readFileSync(path.join(root, "fixtures", "short75", "script.json"), "utf8"));
    expect(() => ScriptSchema.parse(s75)).not.toThrow();
  });
});
