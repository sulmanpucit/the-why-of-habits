import { describe, it, expect } from "vitest";
import { ScriptSchema, VideoPropsSchema, WordsFileSchema, buildVideoProps } from "../src/index";

const script = {
  id: "chair-push",
  title: "Why people push their chair in",
  seed: "abc123",
  accent: "#ff5a36",
  scenes: [
    { id: "s1", narration: "Why do people push", icon: "Armchair" },
    { id: "s2", narration: "their chair in?", icon: "Brain" },
  ],
};

const words = [
  { text: "Why", startMs: 0, endMs: 200 },
  { text: "do", startMs: 200, endMs: 300 },
  { text: "people", startMs: 300, endMs: 600 },
  { text: "push", startMs: 600, endMs: 900 },
  { text: "their", startMs: 900, endMs: 1100 },
  { text: "chair", startMs: 1100, endMs: 1400 },
  { text: "in", startMs: 1400, endMs: 1600 },
];

describe("ScriptSchema", () => {
  it("parses and applies defaults", () => {
    const s = ScriptSchema.parse(script);
    expect(s.voice).toBe("en-GB-RyanNeural");
    expect(s.rate).toBe("+12%");
  });

  it("applies ElevenLabs tts defaults when tts block absent", () => {
    const s = ScriptSchema.parse(script);
    expect(s.tts).toEqual({
      provider: "elevenlabs-fal",
      voice: "Brian",
      model: "fal-ai/elevenlabs/tts/eleven-v3",
      stability: 0.5,
    });
  });

  it("accepts tts.provider edge and rejects bad tts values", () => {
    expect(ScriptSchema.parse({ ...script, tts: { provider: "edge" } }).tts.provider).toBe("edge");
    expect(() => ScriptSchema.parse({ ...script, tts: { provider: "nope" } })).toThrow();
    expect(() => ScriptSchema.parse({ ...script, tts: { stability: 1.5 } })).toThrow();
  });

  it("rejects bad rate", () => {
    expect(() => ScriptSchema.parse({ ...script, rate: "fast" })).toThrow();
  });

  it("rejects empty scenes", () => {
    expect(() => ScriptSchema.parse({ ...script, scenes: [] })).toThrow();
  });
});

describe("CalloutSchema via ScriptSchema", () => {
  const withCallout = (callout: unknown, idx = 1) => ({
    ...script,
    scenes: script.scenes.map((sc, i) => (i === idx ? { ...sc, callout } : sc)),
  });

  it("accepts count and pill callouts", () => {
    expect(() => ScriptSchema.parse(withCallout({ kind: "count", value: 73, suffix: "%", label: "of people" }))).not.toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "pill", text: "Habit loop" }))).not.toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "pill", text: "X", icon: "Repeat" }))).not.toThrow();
  });

  it("rejects invalid callouts", () => {
    expect(() => ScriptSchema.parse(withCallout({ kind: "count" }))).toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "count", value: -1 }))).toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "bubble", text: "x" }))).toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "pill", text: "x".repeat(29) }))).toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "count", value: 1, label: "y".repeat(33) }))).toThrow();
    expect(() => ScriptSchema.parse(withCallout({ kind: "pill", text: "x", icon: "Rocket" }))).toThrow();
  });

  it("rejects a callout on the hook scene", () => {
    const r = ScriptSchema.safeParse(withCallout({ kind: "pill", text: "Habit loop" }, 0));
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toMatch(/hook title/);
  });

  it("passes callout through buildVideoProps and omits the key when absent", () => {
    const s = ScriptSchema.parse(withCallout({ kind: "count", value: 73, suffix: "%", label: "of people" }));
    const p = buildVideoProps(s, words, 1650);
    expect(p.scenes[1].callout).toEqual({ kind: "count", value: 73, suffix: "%", label: "of people" });
    expect(Object.keys(p.scenes[0])).not.toContain("callout");
    expect(() => VideoPropsSchema.parse(p)).not.toThrow();
  });
});

describe("buildVideoProps", () => {
  const props = buildVideoProps(ScriptSchema.parse(script), words, 1650);

  it("maps captions from words", () => {
    expect(props.captions).toHaveLength(words.length);
    props.captions.forEach((c, i) => {
      expect(c.startMs).toBe(words[i].startMs);
      expect(c.timestampMs).toBe(words[i].startMs);
      expect(c.confidence).toBeNull();
    });
    expect(props.captions[0].text).toBe("Why");
    expect(props.captions[1].text).toBe(" do");
    expect(props.audioDurationMs).toBe(1650);
  });

  it("is VideoPropsSchema-valid", () => {
    expect(() => VideoPropsSchema.parse(props)).not.toThrow();
    expect(props.fps).toBe(30);
    expect(props.tailMs).toBe(600);
    expect(props.audioFile).toBe("narration.mp3");
  });

  it("assigns scene ranges from word token ranges", () => {
    expect(props.scenes[0]).toEqual({ id: "s1", icon: "Armchair", startMs: 0, endMs: 900 });
    expect(props.scenes[1]).toEqual({ id: "s2", icon: "Brain", startMs: 900, endMs: 1600 });
  });
});

describe("WordsFileSchema", () => {
  const base = { provider: "edge", voice: "en-GB-RyanNeural", rate: "+12%", words: [{ text: "a", startMs: 0, endMs: 1 }] };
  it("accepts the old shape", () => {
    expect(() => WordsFileSchema.parse(base)).not.toThrow();
  });
  it("accepts optional model/fallback fields", () => {
    const w = WordsFileSchema.parse({ ...base, model: "m", fallbackFrom: "elevenlabs-fal", fallbackReason: "FAL_KEY not set" });
    expect(w.fallbackFrom).toBe("elevenlabs-fal");
    expect(w.model).toBe("m");
  });
});
