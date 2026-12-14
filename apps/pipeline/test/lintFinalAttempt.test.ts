import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_PLAN, ScriptLlmSchema, type ScriptLlm } from "@pe/core";
import { isSentenceLengthIssue, lintFact, lintFormat, lintScriptBase } from "@pe/content/lint";
import { scriptLlmToScript } from "@pe/content/mapScript";
import { SCRIPT_MAX_ATTEMPTS } from "@pe/content/models";
import { runScriptLoop, type ScriptGate } from "@pe/content/scriptLoop";
import { describe, expect, it } from "vitest";
import { createContext } from "../src/dryrun/context";
import { lintGate } from "../src/dryrun/gates/lint";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const SLUG = "pushing-your-chair-in";
const DATE = "2026-12-03";
const fixture: ScriptLlm = ScriptLlmSchema.parse(readJson(path.join(ROOT, "fixtures/dry-run/llm-script.json")));

function ctxFor() {
  const outDir = mkdtempSync(path.join(tmpdir(), "pe-lintfinal-"));
  const topics = readJson(path.join(ROOT, "data/topics.json")).topics;
  const logs: string[] = [];
  const ctx = createContext(
    { date: DATE, record: false, stateDir: "data", outRoot: path.dirname(outDir), offline: false, concurrency: 2 },
    {
      llm: { parse: async () => { throw new Error("no llm in unit tests"); } },
      fetch: (async () => new Response("", { status: 404 })) as typeof fetch,
      log: (m: string) => logs.push(m),
    },
  );
  ctx.outDir = outDir;
  ctx.runId = path.basename(outDir);
  ctx.topic = topics.find((t: any) => t.slug === SLUG);
  ctx.plan = { ...DEFAULT_PLAN, seed: `${DATE}:${SLUG}` };
  return { ctx, logs };
}

function withBeat2(narration: string): ScriptLlm {
  const beats = fixture.beats.map((b) => ({ ...b }));
  beats[2] = { ...beats[2], narration };
  return { ...fixture, beats };
}

// A mid-beat sentence of 13 words replaces an 8-word one; total chars stay inside 600-760.
const LENGTH_ONLY = withBeat2(
  "Second, we learned it as kids. Small rules about shared spaces tend to stick with people for many years. Tidy places can quietly signal a rule.",
);
// Same, plus a British spelling (a non-length lint issue).
const MIXED = withBeat2(
  "Second, we learned it as kids. Small rules about shared spaces tend to stick with people for many years. Tidy places can quietly signal a colour rule.",
);

const allIssues = (llm: ScriptLlm, ctx: ReturnType<typeof ctxFor>["ctx"]) => [
  ...new Set([...lintScriptBase(llm), ...lintFormat(llm, ctx.topic), ...lintFact(llm, ctx.topic)]),
];

const check = (ctx: ReturnType<typeof ctxFor>["ctx"], llm: ScriptLlm, attempt: number) =>
  lintGate(ctx).check({ attempt, llm, script: scriptLlmToScript(llm, ctx.topic, ctx.plan) });

describe("lintGate final-attempt sentence-length relaxation", () => {
  it("fixtures are what the tests claim", () => {
    const { ctx } = ctxFor();
    const len = allIssues(LENGTH_ONLY, ctx);
    expect(len).toHaveLength(1);
    expect(isSentenceLengthIssue(len[0]!)).toBe(true);
    const mixed = allIssues(MIXED, ctx);
    expect(mixed.some((i) => isSentenceLengthIssue(i))).toBe(true);
    expect(mixed.some((i) => !isSentenceLengthIssue(i))).toBe(true);
  });

  it("passes on the final attempt, recording accepted notes and logging", async () => {
    const { ctx, logs } = ctxFor();
    const res = await check(ctx, LENGTH_ONLY, SCRIPT_MAX_ATTEMPTS);
    expect(res.status).toBe("pass");
    expect(res.issues).toEqual([]);
    const accepted = allIssues(LENGTH_ONLY, ctx);
    expect(res.data).toEqual({ attempt: SCRIPT_MAX_ATTEMPTS, accepted });
    expect(ctx.gateData.lint).toEqual({ attempt: SCRIPT_MAX_ATTEMPTS, accepted });
    expect(logs.some((l) => l.includes(`lint attempt ${SCRIPT_MAX_ATTEMPTS}: final attempt, accepted 1 sentence-length note(s) for owner review`))).toBe(true);
  });

  it("still rewrites on every non-final attempt", async () => {
    for (let attempt = 1; attempt < SCRIPT_MAX_ATTEMPTS; attempt++) {
      const { ctx } = ctxFor();
      const res = await check(ctx, LENGTH_ONLY, attempt);
      expect(res.status).toBe("rewrite");
      expect(res.issues.some(isSentenceLengthIssue)).toBe(true);
      expect(ctx.gateData.lint).toBeUndefined();
    }
  });

  it("still rewrites on the final attempt when another lint issue is present", async () => {
    const { ctx } = ctxFor();
    const res = await check(ctx, MIXED, SCRIPT_MAX_ATTEMPTS);
    expect(res.status).toBe("rewrite");
    expect(res.issues.some(isSentenceLengthIssue)).toBe(true);
    expect(res.issues.some((i) => !isSentenceLengthIssue(i))).toBe(true);
    expect(ctx.gateData.lint).toBeUndefined();
  });

  it("a chars-length issue alongside a length-only script still blocks on the final attempt", async () => {
    const { ctx } = ctxFor();
    const beats = LENGTH_ONLY.beats.map((b) => ({ ...b }));
    beats[4] = { ...beats[4]!, narration: beats[4]!.narration.replace("It's your brain quietly ticking a box.", "It's your brain quietly ticking a box that feels deeply satisfying overall.") };
    const res = await check(ctx, { ...LENGTH_ONLY, beats }, SCRIPT_MAX_ATTEMPTS);
    expect(res.status).toBe("rewrite");
    expect(res.issues.some((i) => i.startsWith("length:"))).toBe(true);
  });
});

describe("runScriptLoop with the final-attempt lint pass", () => {
  const fakeChecker = (calls: number[], pass: (attempt: number) => boolean): ScriptGate => ({
    name: "checker",
    exitCode: 10,
    expensive: true,
    async check({ attempt }) {
      calls.push(attempt);
      return pass(attempt) ? { status: "pass", issues: [] } : { status: "rewrite", issues: ["source_mismatch: serious"] };
    },
  });

  it("a serious checker issue on attempt 5 still exhausts the loop", async () => {
    const { ctx } = ctxFor();
    const calls: number[] = [];
    const res = await runScriptLoop({
      generate: async () => LENGTH_ONLY,
      toScript: (l) => scriptLlmToScript(l, ctx.topic, ctx.plan),
      gates: [lintGate(ctx), fakeChecker(calls, () => false)],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("exhausted");
    // Lint failed attempts 1..4 (checker skipped), then lint passed on 5 and the checker ran.
    expect(calls).toEqual([SCRIPT_MAX_ATTEMPTS]);
  });

  it("passes on attempt 5 when the checker passes, with accepted notes in gateData.lint", async () => {
    const { ctx } = ctxFor();
    const calls: number[] = [];
    const res = await runScriptLoop({
      generate: async () => LENGTH_ONLY,
      toScript: (l) => scriptLlmToScript(l, ctx.topic, ctx.plan),
      gates: [lintGate(ctx), fakeChecker(calls, (a) => a === SCRIPT_MAX_ATTEMPTS)],
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.attempts).toBe(SCRIPT_MAX_ATTEMPTS);
      const lint = res.gateData.lint as { accepted: string[] };
      expect(lint.accepted).toHaveLength(1);
      expect(isSentenceLengthIssue(lint.accepted[0]!)).toBe(true);
    }
  });
});
