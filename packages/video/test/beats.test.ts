import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BEAT_ICONS, BEAT_TYPES, BeatSpecSchema, type VideoProps } from "@pe/core";
import { BEAT_EXAMPLES } from "../src/beats/examples";
import { BEAT_ICON_COMPONENTS } from "../src/neon/icons";
import { BEAT_COMPONENTS } from "../src/beats";
import { NeonShort } from "../src/neon/NeonShort";
import { FlatShort, Short } from "../src/Short";

const here = path.dirname(fileURLToPath(import.meta.url));

const isComponent = (c: unknown) =>
  typeof c === "function" || (typeof c === "object" && c !== null && "$$typeof" in (c as object));

const baseProps: VideoProps = {
  seed: "t",
  accent: "#FF4FD8",
  fps: 30,
  tailMs: 600,
  audioFile: "narration.mp3",
  audioDurationMs: 3000,
  title: "T",
  scenes: [{ id: "s1", icon: "Brain", startMs: 0, endMs: 3000 }],
  captions: [],
  captionPages: [],
};

describe("neon icons", () => {
  it("every BEAT_ICONS name resolves to a lucide component", () => {
    for (const name of BEAT_ICONS) {
      expect(isComponent(BEAT_ICON_COMPONENTS[name]), name).toBe(true);
    }
    expect(Object.keys(BEAT_ICON_COMPONENTS).sort()).toEqual([...BEAT_ICONS].sort());
  });
});

describe("BEAT_COMPONENTS", () => {
  it("only registers known beat types, each a component", () => {
    for (const [type, C] of Object.entries(BEAT_COMPONENTS)) {
      expect(BEAT_TYPES as readonly string[]).toContain(type);
      expect(isComponent(C), type).toBe(true);
    }
  });
});

describe("full coverage (16 of 16)", () => {
  it("registers exactly BEAT_TYPES", () => {
    expect(Object.keys(BEAT_COMPONENTS).sort()).toEqual([...BEAT_TYPES].sort());
  });

  it("has one parsing example per beat type", () => {
    expect(BEAT_EXAMPLES.map((e) => e.type).sort()).toEqual([...BEAT_TYPES].sort());
    for (const ex of BEAT_EXAMPLES) {
      expect(BeatSpecSchema.safeParse(ex).success, ex.type).toBe(true);
    }
  });

  it("beat components only take the params-only BeatProps contract", () => {
    // Static check: no beat reads props.beats, captions, title or scenes (params-only rendering).
    for (const f of ["objects.tsx", "symbols.tsx", "data.tsx"]) {
      const src = readFileSync(path.join(here, "../src/beats", f), "utf8");
      expect(src, f).not.toMatch(/captionPages|props\.beats|\btitle\b|\.scenes\b/);
    }
  });
});

describe("Short routing", () => {
  it("routes props with beats to NeonShort", () => {
    const el = Short({
      ...baseProps,
      beats: [
        {
          id: "s1-u0",
          sceneId: "s1",
          text: "Hi there.",
          startMs: 0,
          endMs: 3000,
          visual: { type: "kinetic-word", params: { word: "HABIT" } },
        },
      ],
    }) as React.ReactElement;
    expect(el.type).toBe(NeonShort);
  });

  it("keeps the flat path for props without beats", () => {
    expect((Short(baseProps) as React.ReactElement).type).toBe(FlatShort);
    expect((Short({ ...baseProps, beats: [] }) as React.ReactElement).type).toBe(FlatShort);
  });

  it("no longer imports the clay kit or the caption scrim", () => {
    const src = readFileSync(path.join(here, "../src/Short.tsx"), "utf8");
    expect(src).not.toMatch(/scenes3d|ClayStage|CaptionScrim/);
  });
});
