// Consecutive recorded dry runs differ on every variation axis (VAR-01..05, ROADMAP criterion 3).
// Everything is faked: no LLM, TTS, render or network call leaves the process.
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BEAT_TYPES, hashSeed, mulberry32 } from "@pe/core";
import { HOOK_GUIDES } from "@pe/content/guides";
import { describe, expect, it } from "vitest";
import { runDryRun } from "../src/dryrun/run";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const TOPICS: Array<{ slug: string; title: string; evidence: string }> = readJson(path.join(ROOT, "data/topics.json")).topics;

// ---------------------------------------------------------------------------------------------
// A small deterministic script writer that follows the plan written into the prompt.

type Flat = {
  type: string;
  subject: string;
  subject2: string;
  mode: string;
  label: string;
  label2: string;
  ticks: string[];
  count: number;
  value: number;
  flag: boolean;
};
const blank: Omit<Flat, "type"> = { subject: "none", subject2: "none", mode: "none", label: "", label2: "", ticks: [], count: 0, value: 0, flag: false };
/** One valid flat visual per beat type (primitive subjects only, so icon swaps cannot break it). */
const VISUALS: Record<string, Partial<Flat>> = {
  "object-action": { subject: "chair", mode: "slide-in" },
  "crossed-out": { subject: "figure", label: "Not this" },
  eye: { mode: "blink" },
  "kinetic-word": { label: "HABIT" },
  counter: { value: 300, label: "times" },
  "chain-reaction": { count: 5, label: "Cue", label2: "Habit" },
  "people-group": { count: 4, value: 1, flag: true },
  "copy-pair": { subject: "figure" },
  "grid-fill": { subject: "figure", count: 9, value: 3 },
  "icon-pulse": { subject: "question", flag: true },
  "closing-ring": { subject: "figure" },
  "progress-bar": { value: 60, flag: true },
  "notification-badge": { subject: "chair", count: 3 },
  transform: { subject: "chair", subject2: "figure" },
  timeline: { ticks: ["Cue", "Act"], label: "Now" },
  "toggle-switch": { label: "Habit", mode: "on" },
};
const visual = (type: string): Flat => ({ ...blank, type, ...VISUALS[type] });

const ADJ = ["quiet", "small", "gentle", "steady", "hidden", "simple", "tiny", "busy", "lazy", "familiar", "sudden", "shared", "careful", "restless", "polite", "silent", "brief", "subtle", "curious", "patient"];
const NOUN = ["habits", "signals", "brains", "routines", "rooms", "friends", "moments", "voices", "faces", "mornings", "cues", "minds", "rules", "choices", "hands", "pauses", "stories", "neighbors", "evenings", "loops"];
const VERB = ["shape", "nudge", "guide", "steer", "follow", "carry", "echo", "mirror", "hold", "spark", "soften", "frame", "color", "settle", "favor", "trigger", "repeat", "reward", "quiet", "anchor"];
const DET = ["the", "our", "each", "every", "some", "those"];
const NOUN2 = ["plan", "move", "reaction", "decision", "greeting", "glance", "promise", "detour", "comment", "gesture", "errand", "reply", "chore", "smile", "visit", "message"];
const PREP = ["at", "near", "during", "after", "before", "around", "beside", "through"];
const PLACE = ["home", "work", "lunch", "dinner", "school", "parties", "meetings", "breakfast", "sunrise", "bedtime", "weekends", "holidays", "concerts", "markets", "airports", "libraries"];

/** D-17 twist lines (sentence 2), one per rotating hook pattern; none answers the question. */
function twistSentence(pattern: string): string {
  switch (pattern) {
    case "number":
      return "There are three quiet reasons behind it.";
    case "nobody-tells-you":
      return "Nobody tells you what your brain gets out of it.";
    case "contradiction":
      return "It looks pointless, yet almost everyone does it.";
    case "scenario":
      return "You are halfway through your day when it happens again.";
    default:
      return "Admit it, you have done this without wondering why.";
  }
}

/** The D-17 mid-video re-hook, placed in beat 3 (inside the middle third for 5-7 beats). */
const REHOOK = "But here's the strange part.";
const REHOOK_BEAT = 3;

interface Ask {
  slug: string;
  opening: string;
  beats: number;
  shortlist: string[];
  hookBeat: string;
  loop: boolean;
  hookPattern: string;
  evidence: string;
}

function parsePrompt(user: string): Ask {
  const title = /^Topic title: (.*)$/m.exec(user)![1]!;
  const topic = TOPICS.find((t) => t.title === title)!;
  const hookPattern = Object.entries(HOOK_GUIDES).find(([, g]) => user.includes(g))![0];
  const shortlist = [...user.matchAll(/^- ([a-z-]+): /gm)].map((m) => m[1]!).filter((t) => (BEAT_TYPES as readonly string[]).includes(t));
  return {
    slug: topic.slug,
    opening: /^Opening sentence, word for word: "(.*)"$/m.exec(user)![1]!,
    beats: Number(/Write exactly (\d+) beats/.exec(user)![1]),
    shortlist,
    hookBeat: /The first visual of beat 0 must be ([a-z-]+)\./.exec(user)![1]!,
    loop: /^Loop:/m.test(user),
    hookPattern,
    evidence: topic.evidence,
  };
}

function bodySentence(rng: () => number, used: Set<string>): string {
  for (;;) {
    const p = <T,>(a: T[]) => a[Math.floor(rng() * a.length)]!;
    const s = `${p(ADJ)} ${p(NOUN)} ${p(VERB)} ${p(DET)} ${p(ADJ)} ${p(NOUN2)} ${p(PREP)} ${p(PLACE)}`;
    const opener = s.split(" ").slice(0, 3).join(" ");
    if (used.has(opener)) continue;
    used.add(opener);
    return s[0]!.toUpperCase() + s.slice(1);
  }
}

const ROLES = (n: number): string[] => {
  const mid = ["evidence", "concept", "evidence", "concept"].slice(0, n - 4);
  return ["hook", "habit", "concept", ...mid, "payoff"];
};

/** Sentences per beat: the hook gets two (title question + twist), the rest share `total - 2` round robin. */
function sentenceCounts(beats: number, total: number): number[] {
  const counts = Array.from({ length: beats }, (_, i) => (i === 0 ? 2 : 0));
  for (let k = 0; k < total - 2; k++) counts[1 + (k % (beats - 1))]!++;
  return counts;
}

/** Narration per beat for the given counts; searches salts until the total is 620-740 chars. */
function narrations(ask: Ask, counts: number[], salt: string): string[] {
  for (let attempt = 0; ; attempt++) {
    const rng = mulberry32(hashSeed(`${salt}:${attempt}`));
    const used = new Set<string>();
    const evidenceBeat = 2;
    const out = counts.map((n, i) => {
      // D-17: the spoken title question, then the twist for the planned hook pattern.
      if (i === 0) return `${ask.opening} ${twistSentence(ask.hookPattern)}`;
      const s = Array.from({ length: n }, () => `${bodySentence(rng, used)}.`);
      if (i === evidenceBeat) s[0] = `One study found that ${s[0]![0]!.toLowerCase()}${s[0]!.slice(1)}`;
      if (i === REHOOK_BEAT) s[0] = REHOOK;
      return s.join(" ");
    });
    out[out.length - 1] = out[out.length - 1]!.replace(/\.$/, ""); // every video loops (D-17)
    const len = out.join(" ").length;
    if (len >= 620 && len <= 740) return out;
    if (attempt > 500) throw new Error("generator could not hit the length window");
  }
}

function writeScript(ask: Ask, salt: string, countsOverride?: number[]) {
  const counts = countsOverride ?? sentenceCounts(ask.beats, 14);
  const text = narrations(ask, counts, salt);
  const rest = ask.shortlist.filter((t) => t !== ask.hookBeat);
  const units = counts.reduce((a, b) => a + b, 0);
  const types = [ask.hookBeat];
  for (let k = 1; k < units; k++) types.push(rest[(k - 1) % rest.length]!);
  types[units - 1] = ask.hookBeat; // the last visual repeats the first (loop)
  let u = 0;
  const roles = ROLES(ask.beats);
  return {
    beats: counts.map((n, i) => ({
      role: roles[i]!,
      narration: text[i]!,
      visuals: Array.from({ length: n }, () => visual(types[u++]!)),
    })),
    claims: [
      { text: "Small cues can steer routine behavior.", beat_index: 2, source_index: 0, evidence: ask.evidence, hedge_phrase: "One study found" },
    ],
    myth_stance: "none",
    hook_promise: "Explains the habit in the title.",
    payoff_delivers: "A plain answer about cues and routines.",
  };
}

const passVerdict = (script: any) => ({
  verdict: "pass",
  myth_stance: "none",
  hook_paid_off: true,
  claims: script.claims.map((c: any, i: number) => ({ claim_index: i, supported: true, label: c.evidence, justification: "matches source" })),
  issues: [],
});

// ---------------------------------------------------------------------------------------------

function harness() {
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-var-state-"));
  const outRoot = mkdtempSync(path.join(tmpdir(), "pe-var-out-"));
  for (const f of ["topics.json", "history.json"]) copyFileSync(path.join(ROOT, "data", f), path.join(stateDir, f));
  let writer: (ask: Ask, attempt: number) => any = (ask) => writeScript(ask, ask.slug);
  let lastScript: any;
  let scriptCalls = 0;
  const llm = {
    async parse(req: any) {
      if (req.purpose === "script") {
        scriptCalls++;
        lastScript = writer(parsePrompt(req.user), scriptCalls);
        return structuredClone(lastScript);
      }
      if (req.purpose === "factcheck") return passVerdict(lastScript);
      throw new Error(`unexpected purpose ${req.purpose}`);
    },
  };
  const fakeFetch = (async () => new Response("not found", { status: 404 })) as unknown as typeof fetch;
  const audio = async (input: any) => {
    copyFileSync(path.join(FX, "narration.mp3"), path.join(input.outDir, "narration.mp3"));
    copyFileSync(path.join(FX, "narration.mp3"), path.join(input.outDir, "mix.m4a"));
    const words = String(input.text)
      .split(/\s+/)
      .filter(Boolean)
      .map((text, i) => ({ text, startMs: i * 300, endMs: i * 300 + 260 }));
    const last = words[words.length - 1]!.endMs;
    return {
      narrationPath: path.join(input.outDir, "narration.mp3"),
      words,
      audioDurationMs: last,
      mixPath: path.join(input.outDir, "mix.m4a"),
      mixDurationMs: last,
      provider: "elevenlabs-fal",
      voice: "Brian",
      musicTrack: input.musicTrack,
      loudness: { integratedLufs: -14.1, truePeakDb: -1.6 },
      sync: { ok: true, snapped: 0, issues: [] },
    };
  };
  const render = async (_props: any, opts: any) => writeFileSync(opts.out, "fake");
  const qa = async () => ({ passed: true, checks: [] });
  const deps = { llm, fetch: fakeFetch, audio, render, qa, log: () => {} };
  const run = (date: string, extra: Record<string, unknown> = {}) =>
    runDryRun({ date, record: true, stateDir, outRoot, offline: false, concurrency: 2, ...extra } as any, deps);
  return {
    stateDir,
    outRoot,
    run,
    setWriter: (w: typeof writer) => {
      writer = w;
      scriptCalls = 0;
    },
    calls: () => scriptCalls,
  };
}

const typesOf = (props: any): string[] => props.beats.map((b: any) => b.visual.type);

describe("consecutive dry runs differ (VAR-01..05)", () => {
  it("three recorded runs rotate every axis; repeats are sent back and fail with exit 11", async () => {
    const h = harness();
    const dates = ["2026-12-03", "2026-12-04", "2026-12-05"];
    const results = [];
    for (const d of dates) results.push(await h.run(d));
    for (const r of results) expect(r.exitCode, r.runId).toBe(0);
    expect(results.map((r) => r.runId)).toEqual([
      "2026-12-03-talk-to-pets-like-people",
      "2026-12-04-pushing-your-chair-in",
      "2026-12-05-hate-asking-for-help",
    ]);

    const plans = results.map((r) => readJson(path.join(r.outDir, "plan.json")));
    const props = results.map((r) => readJson(path.join(r.outDir, "props.json")));    for (const p of plans) expect(p).not.toHaveProperty("palette");
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        expect(`${plans[i].archetype}|${plans[i].layout}`).not.toBe(`${plans[j].archetype}|${plans[j].layout}`);
      }
    }
    expect(new Set(plans.map((p) => p.hookPattern)).size).toBe(3);
    for (let i = 1; i < 3; i++) {
      expect(plans[i].hookBeat).not.toBe(plans[i - 1].hookBeat);
      expect(plans[i].accent).not.toBe(plans[i - 1].accent);
      expect(typesOf(props[i])).not.toEqual(typesOf(props[i - 1]));
    }
    for (let i = 0; i < 3; i++) expect(typesOf(props[i])[0]).toBe(plans[i].hookBeat);
    // D-17: every run opens with its title question, rotates only the twist, and loops.
    for (let i = 0; i < 3; i++) {
      const title = TOPICS.find((t) => results[i]!.runId.endsWith(t.slug))!.title;
      const llmScript = readJson(path.join(results[i]!.outDir, "script.llm.json"));
      expect(llmScript.beats[0].narration.startsWith(`${title} `)).toBe(true);
      expect(plans[i].hookPattern).not.toBe("question");
      expect(plans[i].loop).toBe(true);
      expect(llmScript.beats.at(-1).narration).not.toMatch(/[.?!]$/);
    }

    const history = readJson(path.join(h.stateDir, "history.json")).records;
    expect(history.length).toBe(3);
    for (let i = 0; i < 3; i++) {
      expect(history[i].beatTypes.length).toBeGreaterThan(0);
      expect(history[i].beatTypes).toEqual(typesOf(props[i]));
      expect(history[i].accent).toBe(plans[i].accent);
      expect(history[i]).not.toHaveProperty("palette");
      expect(history[i]).not.toHaveProperty("sceneTypes");
    }

    // Run 4: the writer repeats run 1's narration verbatim under run 1's plan.
    const run1Plan = { ...plans[0] };
    delete run1Plan.relaxed;
    const run1Script = readJson(path.join(results[0]!.outDir, "script.llm.json"));
    // Only the D-17 opener follows this run's topic title, so the format lint passes and the
    // similarity gate is what sends it back.
    h.setWriter((ask) => {
      const copy = structuredClone(run1Script);
      copy.beats[0].narration = copy.beats[0].narration.replace(/^.*?\? /, `${ask.opening} `);
      return copy;
    });
    const r4 = await h.run("2026-12-06", { record: false, planOverride: run1Plan });
    expect(r4.exitCode).toBe(11);
    expect(h.calls()).toBe(5);
    const log4 = readJson(path.join(r4.outDir, "run.json")).gateLog;
    const sim4 = log4.filter((g: any) => g.gate === "similarity");
    expect(sim4.length).toBe(5);
    expect(sim4.every((g: any) => g.status === "rewrite")).toBe(true);
    expect(sim4[0].issues.some((i: string) => i.startsWith("similarity: trigram"))).toBe(true);

    // Run 5: fresh narration, but run 1's beat-type sequence.
    const counts = run1Script.beats.map((b: any) => b.visuals.length);
    h.setWriter((ask) => {
      const fresh = writeScript({ ...ask, slug: "never-post-photos" }, "fresh-words", counts);
      fresh.beats.forEach((b: any, i: number) => (b.visuals = structuredClone(run1Script.beats[i].visuals)));
      return fresh;
    });
    const r5 = await h.run("2026-12-07", { record: false, planOverride: run1Plan });
    const log5 = readJson(path.join(r5.outDir, "run.json")).gateLog;
    const sim5 = log5.filter((g: any) => g.gate === "similarity");
    expect(sim5.length).toBeGreaterThan(0);
    const issues5: string[] = sim5.flatMap((g: any) => g.issues);
    expect(issues5.some((i) => i.startsWith("similarity: beats"))).toBe(true);
    expect(issues5.some((i) => i.startsWith("similarity: trigram"))).toBe(false);
    expect(r5.exitCode).toBe(11);
  });

  it("a loop plan ends on an open line and a closing visual that repeats the first (VAR-05)", async () => {
    const h = harness();
    const r = await h.run("2026-12-03", { record: false, planOverride: { loop: true, pacing: { beats: 6, tailMs: 0 } } });
    expect(r.exitCode).toBe(0);
    const plan = readJson(path.join(r.outDir, "plan.json"));
    expect(plan.loop).toBe(true);
    const script = readJson(path.join(r.outDir, "script.llm.json"));
    expect(script.beats.at(-1).narration).not.toMatch(/[.?!]$/);
    const beats = readJson(path.join(r.outDir, "props.json")).beats;
    expect(beats.at(-1).visual).toEqual(beats[0].visual);

    // The same plan with a closed last line is sent back by the variation gate.
    h.setWriter((ask) => {
      const s = writeScript(ask, ask.slug);
      s.beats.at(-1)!.narration += ".";
      return s;
    });
    const bad = await h.run("2026-12-03", { record: false, planOverride: { loop: true, pacing: { beats: 6, tailMs: 0 } } });
    expect(bad.exitCode).toBe(11);
    const log = readJson(path.join(bad.outDir, "run.json")).gateLog.filter((g: any) => g.gate === "variation");
    expect(log[0].issues.some((i: string) => i.includes("loop ending"))).toBe(true);
  });
});
