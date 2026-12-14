import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, type ScriptLlm } from "@pe/core";
import { CARE_PATTERN, lintBeats, lintFormat, lintScriptBase, middleBeats } from "../src/lint";
import { REHOOK_PHRASES } from "../src/guides";
import { topic as helperTopic } from "./helpers";

const root = path.resolve(__dirname, "../../..");
const fixture = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));

type Visual = ScriptLlm["beats"][number]["visuals"][number];
function withVisual(beat: number, k: number, patch: Partial<Visual>): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b, visuals: b.visuals.map((v) => ({ ...v })) }));
  beats[beat]!.visuals[k] = { ...beats[beat]!.visuals[k]!, ...patch };
  return { ...fixture, beats };
}

function withNarration(idx: number, text: string): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b }));
  beats[idx] = { ...beats[idx], narration: text };
  return { ...fixture, beats };
}

describe("lintScriptBase", () => {
  it("fixture lints clean", () => {
    expect(lintScriptBase(fixture)).toEqual([]);
  });

  it("flags too short", () => {
    const beats = fixture.beats.map((b) => ({ ...b, narration: "Short one." }));
    const issues = lintScriptBase({ ...fixture, beats });
    expect(issues.some((i) => i.startsWith("length:") && i.includes("target 600-760"))).toBe(true);
  });

  it("flags too long and hard reject length", () => {
    const issues = lintScriptBase(withNarration(1, "word ".repeat(100)));
    expect(issues.some((i) => i.startsWith("length:"))).toBe(true);
    expect(issues.some((i) => i.startsWith("reject-length:"))).toBe(true);
    const base = fixture.beats.map((b) => b.narration.trim()).join(" ").length;
    const need = 800 - (base - fixture.beats[1].narration.length);
    const mid = lintScriptBase(withNarration(1, "x".repeat(need)));
    expect(mid.some((i) => i.startsWith("length:"))).toBe(true);
    expect(mid.some((i) => i.startsWith("reject-length:"))).toBe(false);
  });

  it("flags arc violations", () => {
    const beats = fixture.beats.map((b) => ({ ...b }));
    beats[0].role = "habit";
    beats[4].role = "evidence";
    const issues = lintScriptBase({ ...fixture, beats });
    expect(issues.filter((i) => i.startsWith("arc:")).length).toBeGreaterThanOrEqual(2);
    const noConcept = fixture.beats.map((b) => ({ ...b, role: b.role === "concept" ? ("evidence" as const) : b.role }));
    expect(lintScriptBase({ ...fixture, beats: noConcept }).some((i) => i.includes("missing concept"))).toBe(true);
  });

  it.each(["There are 3 reasons.", "See [1] here.", "a <b> tag", "Nice \u{1F600} one"])("flags bad chars: %s", (t) => {
    expect(lintScriptBase(withNarration(1, t)).some((i) => i.startsWith("chars:"))).toBe(true);
  });

  it("flags British spelling in narration and on-screen labels", () => {
    expect(lintScriptBase(withNarration(1, "Your favourite behaviour.")).some((i) => i.startsWith("spelling:") && i.includes("favourite"))).toBe(true);
    const issues = lintScriptBase(withVisual(2, 0, { label: "Colour code" }));
    expect(issues.some((i) => i.startsWith("beats:") && i.includes("colour"))).toBe(true);
    expect(lintBeats(withVisual(4, 2, { type: "timeline", ticks: ["Mum", "Today"] })).some((i) => i.includes("mum"))).toBe(true);
  });

  it("flags care patterns in narration and on-screen labels", () => {
    expect(lintScriptBase(withNarration(1, "This is a disorder.")).some((i) => i.startsWith("care:"))).toBe(true);
    expect(lintScriptBase(withVisual(2, 1, { label2: "Seek help" })).some((i) => i.startsWith("beats:") && i.includes("Seek help"))).toBe(true);
  });

  it.each(["secure", "procure", "curious", "accurate", "therapeutic", "the bipolarity of magnets", "a disorderly queue"])(
    "no care match for %s",
    (t) => {
      expect(CARE_PATTERN.test(t)).toBe(false);
    },
  );

  it.each(["Cure", "you SHOULD", "a therapist"])("care match for %s", (t) => {
    expect(CARE_PATTERN.test(t)).toBe(true);
  });

  it("flags a visual unit over 14 words and asks to split it", () => {
    const long = "Standing up from a big wooden table can trigger a tiny routine that runs on autopilot.";
    const issues = lintScriptBase(withNarration(1, `${long} Your hands often move before you decide anything.`));
    expect(issues.some((i) => i.startsWith("beats:") && i.includes("16 words") && i.includes("split"))).toBe(true);
  });

  it("flags the same beat type twice in a row, across beat boundaries too", () => {
    // The D-17 fixture hook ends on a closing-ring visual (title, twist, open loop).
    const issues = lintBeats(withVisual(1, 0, { type: "closing-ring", subject: "Brain", mode: "none", label: "" }));
    expect(issues.some((i) => i.includes("beat 0 visual 2 and beat 1 visual 0 are both closing-ring"))).toBe(true);
    expect(lintBeats(withVisual(3, 2, { type: "grid-fill" })).some((i) => i.includes("both grid-fill"))).toBe(true);
  });

  it("caps the last sentence of each beat at 10 words (the scene-boundary pause counts toward 5.5 s)", () => {
    const long = "After hundreds and hundreds of repeats, standing up can start the routine.";
    const issues = lintBeats(withNarration(1, `First, it's a habit. ${long}`));
    expect(issues.some((i) => i.startsWith("beats:") && i.includes("last sentence of beat 1") && i.includes("12 words"))).toBe(true);
    expect(issues.some((i) => i.includes("last sentence of beat 1") && i.includes("split it into two sentences") && i.includes("max 10"))).toBe(true);
    // The same sentence mid-beat is fine.
    expect(lintBeats(withNarration(1, `${long} First, it's a habit.`)).some((i) => i.includes("last sentence"))).toBe(false);
  });

  it.each(["Proof", "evidence", "Science says", "It proves"])("flags an on-screen evidence claim: %s", (label) => {
    expect(lintScriptBase(withVisual(2, 0, { label })).some((i) => i.startsWith("beats:") && i.includes("evidence claim"))).toBe(true);
  });

  it("ignores sentinel labels and has no callout rule", () => {
    expect(lintBeats(fixture)).toEqual([]);
    expect(lintScriptBase(fixture).some((i) => i.startsWith("callout:"))).toBe(false);
  });
});

describe("lintFormat (D-17 question-first format)", () => {
  const topic = { ...helperTopic, title: "Why do people push their chair in when they leave?" };
  const fmt = (issues: string[]) => issues.filter((i) => i.startsWith("format:"));

  it("the D-17 fixture passes the opener and re-hook rules", () => {
    expect(lintFormat(fixture, topic)).toEqual([]);
  });

  it("asks for the exact title sentence when beat 0 opens with anything else", () => {
    const llm = withNarration(0, "Nobody asked you to push your chair in. You did it anyway.");
    const issues = fmt(lintFormat(llm, topic));
    expect(issues.length).toBe(1);
    expect(issues[0]).toContain('"Why do people push their chair in when they leave?"');
    expect(issues[0]).toMatch(/word for word/);
  });

  it("ignores case and punctuation in the opener", () => {
    const rest = fixture.beats[0]!.narration.replace(/^.*?\?\s*/, "");
    const llm = withNarration(0, `why do people push their chair in when they leave. ${rest}`);
    expect(fmt(lintFormat(llm, topic)).some((i) => i.includes("word for word"))).toBe(false);
  });

  it("compares digits in the title as spoken words", () => {
    const t = { ...topic, title: "Why do people say we can only have 150 friends?" };
    const llm = withNarration(0, "Why do people say we can only have one hundred fifty friends? It is not just a number.");
    expect(fmt(lintFormat(llm, t)).some((i) => i.includes("word for word"))).toBe(false);
    const miss = fmt(lintFormat(withNarration(0, "Why can we only have friends? It is not just a number."), t));
    expect(miss[0]).toContain('"Why do people say we can only have one hundred fifty friends?"');
  });

  it("middleBeats covers the middle third of the beats", () => {
    expect(middleBeats(5)).toEqual([1, 2, 3]);
    expect(middleBeats(6)).toEqual([2, 3]);
    expect(middleBeats(7)).toEqual([2, 3, 4]);
  });

  it("soft re-hook rule: a middle beat must carry a re-hook phrase", () => {
    const strip = (t: string) => t.replace(/But here's the strange part\.\s*/i, "Then there is one more thing to notice. ");
    const beats = fixture.beats.map((b) => ({ ...b, narration: strip(b.narration) }));
    const issues = fmt(lintFormat({ ...fixture, beats }, topic));
    expect(issues.length).toBe(1);
    expect(issues[0]).toMatch(/re-hook/);
    expect(issues[0]).toContain("But here's the strange part");

    // A re-hook only in the payoff is not mid-video.
    const late = beats.map((b, i) => (i === beats.length - 1 ? { ...b, narration: `Here's the twist. ${b.narration}` } : b));
    expect(fmt(lintFormat({ ...fixture, beats: late }, topic)).some((i) => i.includes("re-hook"))).toBe(true);
  });

  it.each(REHOOK_PHRASES.map((p) => [p]))("re-hook phrase %s counts in a middle beat", (phrase) => {
    const beats = fixture.beats.map((b) => ({ ...b, narration: b.narration.replace(/But here's the strange part\./i, "Okay now.") }));
    beats[2] = { ...beats[2]!, narration: `${phrase[0]!.toUpperCase()}${phrase.slice(1)}. ${beats[2]!.narration}` };
    expect(fmt(lintFormat({ ...fixture, beats }, topic)).some((i) => i.includes("re-hook"))).toBe(false);
  });

  it("lintScriptBase stays topic-free and has no format rule", () => {
    expect(lintScriptBase(withNarration(0, "Nobody asked you to push your chair in. You did it anyway.")).some((i) => i.startsWith("format:"))).toBe(false);
  });
});
