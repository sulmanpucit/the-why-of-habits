import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BEAT_LIMITS,
  CAPTION_BOX,
  NEON,
  ScriptSchema,
  WordsFileSchema,
  buildVideoProps,
  type BeatSpec,
  type VideoProps,
} from "@pe/core";
import { QA_THRESHOLDS } from "@pe/qa/thresholds";
import {
  checkBeats,
  checkCaptions,
  checkContrastTokens,
  checkIntegrity,
  checkOverflow,
} from "@pe/qa/checks/content";
import { QA_CHECK_ORDER } from "@pe/qa/runQa";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const j = (p: string) => JSON.parse(readFileSync(path.join(root, p), "utf8"));

const words = WordsFileSchema.parse(j("fixtures/short45/words.json")).words;
const base = ScriptSchema.parse(j("fixtures/short45/script.json"));

/** The 02-07 spike beats for the short45 fixture (3, 3, 4, 3, 3 units per scene). */
const VISUALS: BeatSpec[] = [
  { type: "object-action", params: { subject: "chair-table", action: "slide-in" } },
  { type: "crossed-out", params: { subject: "MessageCircle", label: "Nobody asked" } },
  { type: "eye", params: { mode: "close" } },
  { type: "kinetic-word", params: { word: "HABIT" } },
  { type: "counter", params: { to: 500, unit: "repetitions" } },
  { type: "chain-reaction", params: { count: 5, startLabel: "Stand up", endLabel: "Push in" } },
  { type: "people-group", params: { count: 4, highlight: 1, links: true } },
  { type: "copy-pair", params: { subject: "chair" } },
  { type: "grid-fill", params: { subject: "chair", count: 9, filled: 9 } },
  { type: "icon-pulse", params: { subject: "Heart", rays: true } },
  { type: "closing-ring", params: { subject: "Check" } },
  { type: "progress-bar", params: { percent: 90, stall: true } },
  { type: "notification-badge", params: { subject: "Bell", count: 3 } },
  { type: "transform", params: { from: "chair", to: "Brain" } },
  { type: "timeline", params: { ticks: ["Child", "Teen", "Adult"], marker: "Years" } },
  { type: "toggle-switch", params: { label: "AUTOPILOT", to: "on" } },
];
const PER_SCENE = [3, 3, 4, 3, 3];

function goodProps(): VideoProps {
  let k = 0;
  const script = ScriptSchema.parse({
    ...base,
    scenes: base.scenes.map((sc, i) => {
      const visuals = VISUALS.slice(k, k + PER_SCENE[i]!);
      k += PER_SCENE[i]!;
      return { ...sc, callout: undefined, visuals };
    }),
  });
  return buildVideoProps(script, words, 48600);
}
const clone = <T>(v: T): T => structuredClone(v);

describe("thresholds", () => {
  it("keeps every QA number in QA_THRESHOLDS and reuses BEAT_LIMITS.maxBeatMs", () => {
    expect(QA_THRESHOLDS).toMatchObject({
      width: 1080, height: 1920, codec: "h264", pixFmt: "yuv420p", fps: 30,
      minDurSec: 30, maxDurSec: 60, maxMixDeltaSec: 1.0, minMeanVolumeDb: -45, maxDeadAirSec: 2.5,
      lufsTarget: -14, lufsTol: 1, maxTruePeakDb: -1.0, minTextContrast: 4.5, minDimContrast: 3.0,
      minFrameContrast: 3.0, maxLowContrastFrac: 0.05, frameSampleEverySec: 2, maxFirstWordMs: 100,
      minFrame0StdDev: 6, maxTokensPerPage: 3,
    });
    expect(QA_THRESHOLDS.maxBeatMs).toBe(BEAT_LIMITS.maxBeatMs);
  });

  it("runs the ten checks in a fixed order", () => {
    expect(QA_CHECK_ORDER).toEqual([
      "container", "duration", "audio", "loudness", "captions", "beats", "overflow", "contrast", "frame0", "integrity",
    ]);
  });
});

describe("captions check", () => {
  it("passes the fixture-derived props", async () => {
    const r = await checkCaptions({ props: goodProps() });
    expect(r).toMatchObject({ id: "captions", passed: true });
  });

  it("fails with no caption pages", async () => {
    const p = { ...goodProps(), captionPages: [] };
    const r = await checkCaptions({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/no caption pages/);
  });

  it("fails when the caption token count differs from the script word count", async () => {
    const p = goodProps();
    p.captions = p.captions.slice(0, -1);
    const r = await checkCaptions({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/token/);
  });

  it("fails on a page with more than 3 tokens", async () => {
    const p = goodProps();
    const pg = clone(p.captionPages[0]!);
    pg.tokens = [...pg.tokens, ...pg.tokens].slice(0, 4);
    p.captionPages = [pg, ...p.captionPages.slice(1)];
    const r = await checkCaptions({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/page 0/);
  });

  it("fails when the last caption ends after the video", async () => {
    const r = await checkCaptions({ props: goodProps(), videoDurationMs: 20000 });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/after the video/);
  });
});

describe("beats check (D-02)", () => {
  it("passes the fixture-derived neon props", async () => {
    const r = await checkBeats({ props: goodProps() });
    expect(r.detail).toMatch(/16 beats/);
    expect(r.passed).toBe(true);
  });

  it("fails props without beats (dry-run videos must be neon)", async () => {
    const p = goodProps();
    delete p.beats;
    const r = await checkBeats({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/no beats/);
    expect((await checkBeats({ props: { ...goodProps(), beats: [] } })).passed).toBe(false);
  });

  it("fails a beat longer than 5.5 s, naming its index, text and duration", async () => {
    const p = goodProps();
    const b = p.beats!;
    b[4] = { ...b[4]!, startMs: b[3]!.startMs + 6000 };
    const r = await checkBeats({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/beat 3/);
    expect(r.detail).toContain(b[3]!.text.slice(0, 20));
    expect(r.detail).toMatch(/6000 ms/);
  });

  it("fails a sentence without a beat", async () => {
    const p = goodProps();
    p.beats = p.beats!.filter((_, i) => i !== 7);
    const r = await checkBeats({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/words/);
  });

  it("fails two sentences sharing one beat", async () => {
    const p = goodProps();
    const b = p.beats!;
    const merged = { ...b[1]!, text: `${b[1]!.text} ${b[2]!.text}`, endMs: b[2]!.endMs };
    p.beats = [b[0]!, merged, ...b.slice(3)];
    const r = await checkBeats({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/beat 1 .*2 units/);
  });

  it("fails an unknown beat type", async () => {
    const p = goodProps();
    (p.beats![2] as { visual: unknown }).visual = { type: "hologram", params: {} };
    const r = await checkBeats({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/beat 2 .*type/);
  });
});

describe("overflow check", () => {
  it("passes a clean Chrome measurement", async () => {
    const p = { ...goodProps(), captionMeasure: { method: "measureText" as const, maxWidthPx: 700, overflowPages: [], widestPageIndex: 3 } };
    const r = await checkOverflow({ props: p });
    expect(r.passed).toBe(true);
    expect(r.detail).toMatch(/measureText/);
  });

  it("fails when the measurement lists overflowing pages", async () => {
    const p = { ...goodProps(), captionMeasure: { method: "measureText" as const, maxWidthPx: 902, overflowPages: [2], widestPageIndex: 2 } };
    const r = await checkOverflow({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/page 2/);
  });

  it("falls back to the 12% margin heuristic when no measurement exists", async () => {
    const p = goodProps();
    p.captionPages = [{ ...p.captionPages[0]!, text: "Incomprehensibilities", fontSize: 104 }];
    const r = await checkOverflow({ props: p });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/heuristic/);
    const short = goodProps();
    short.captionPages = [{ ...short.captionPages[0]!, text: "Hi there", fontSize: 104 }];
    const ok = await checkOverflow({ props: short });
    expect(ok.passed).toBe(true);
    expect(ok.detail).toMatch(/heuristic/);
    expect(CAPTION_BOX.maxWidth).toBe(840);
  });
});

describe("contrast token pass (D-04, neon only)", () => {
  it("passes the fixed neon caption colours", async () => {
    const r = await checkContrastTokens();
    expect(r.passed).toBe(true);
  });

  it("fails a near-white captionDim token set", async () => {
    const r = await checkContrastTokens({ ...NEON, captionDim: "#F0F0F0", bg: { ...NEON.bg, captionBand: "#E8E8F0" } });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/captionDim/);
  });

  it("fails low-contrast caption text", async () => {
    const r = await checkContrastTokens({ ...NEON, captionText: "#2A3466" });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/captionText/);
  });
});

describe("integrity check (D-07)", () => {
  it("passes a recorded voice", async () => {
    expect((await checkIntegrity({ run: { voice: "Brian", provider: "elevenlabs-fal" } })).passed).toBe(true);
    expect((await checkIntegrity({ run: { voice: "fixture", provider: "fixture" } })).passed).toBe(true);
    expect((await checkIntegrity({ run: { voice: "en-GB-RyanNeural", provider: "edge", fallbackFrom: "elevenlabs-fal" } })).passed).toBe(true);
  });

  it("fails a missing or 'none' voice", async () => {
    expect((await checkIntegrity({ run: { provider: "fixture" } })).passed).toBe(false);
    expect((await checkIntegrity({ run: { voice: "none", provider: "fixture" } })).passed).toBe(false);
  });

  it("fails an edge voice without a logged fallback", async () => {
    const r = await checkIntegrity({ run: { voice: "en-GB-RyanNeural", provider: "edge" } });
    expect(r.passed).toBe(false);
    expect(r.detail).toMatch(/fallback/);
  });
});
