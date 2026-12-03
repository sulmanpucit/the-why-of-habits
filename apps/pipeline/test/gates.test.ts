import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_PLAN, VariationPlanSchema } from "@pe/core";
import { scriptLlmToScript } from "@pe/content/mapScript";
import { describe, expect, it } from "vitest";
import { makeRunId, writeArtifact, writeSummary } from "../src/dryrun/artifacts";
import { createContext } from "../src/dryrun/context";
import { buildGates } from "../src/dryrun/gates/index";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const SLUG = "pushing-your-chair-in";
const DATE = "2026-12-03";

function ctxFor(outDir: string) {
  const topics = readJson(path.join(ROOT, "data/topics.json")).topics;
  const ctx = createContext(
    { date: DATE, record: false, stateDir: "data", outRoot: path.dirname(outDir), offline: false, concurrency: 2 },
    { llm: { parse: async () => { throw new Error("no llm in unit tests"); } }, fetch: (async () => new Response("", { status: 404 })) as typeof fetch },
  );
  ctx.outDir = outDir;
  ctx.runId = path.basename(outDir);
  ctx.topic = topics.find((t: any) => t.slug === SLUG);
  ctx.plan = { ...DEFAULT_PLAN, seed: `${DATE}:${SLUG}` };
  return ctx;
}

describe("dry-run artifacts", () => {
  it("makeRunId builds date-slug, adds a numeric suffix when the dir exists, and rejects bad slugs", () => {
    const root = mkdtempSync(path.join(tmpdir(), "pe-runid-"));
    expect(makeRunId(DATE, SLUG, undefined, root)).toBe(`${DATE}-${SLUG}`);
    mkdirSync(path.join(root, `${DATE}-${SLUG}`));
    expect(makeRunId(DATE, SLUG, undefined, root)).toBe(`${DATE}-${SLUG}-2`);
    mkdirSync(path.join(root, `${DATE}-${SLUG}-2`));
    expect(makeRunId(DATE, SLUG, undefined, root)).toBe(`${DATE}-${SLUG}-3`);
    expect(makeRunId(DATE, SLUG, "abc", root)).toBe(`${DATE}-${SLUG}-abc`);
    expect(() => makeRunId(DATE, "a/b", undefined, root)).toThrow();
    expect(() => makeRunId("../x", SLUG, undefined, root)).toThrow();
  });

  it("writeArtifact refuses names that resolve outside outDir", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "pe-art-"));
    const ctx = ctxFor(outDir);
    await expect(writeArtifact(ctx, "../x.json", { a: 1 })).rejects.toThrow(/outside/);
    await expect(writeArtifact(ctx, "/etc/x.json", { a: 1 })).rejects.toThrow(/outside/);
    await writeArtifact(ctx, "ok.json", { a: 1 });
    expect(readJson(path.join(outDir, "ok.json"))).toEqual({ a: 1 });
    await writeArtifact(ctx, "note.md", "hello");
    expect(readFileSync(path.join(outDir, "note.md"), "utf8")).toBe("hello");
  });

  it("writeSummary records the voice fallback (D-07) and the plan generically", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "pe-sum-"));
    const ctx = ctxFor(outDir);
    ctx.audio = {
      narrationPath: "n.mp3",
      words: [],
      audioDurationMs: 40000,
      mixPath: "mix.m4a",
      mixDurationMs: 40600,
      provider: "edge",
      voice: "en-GB-RyanNeural",
      fallbackFrom: "elevenlabs-fal",
      fallbackReason: "fal 503",
      musicTrack: "generated",
      loudness: { integratedLufs: -14.1, truePeakDb: -1.8 },
      sync: { ok: true, snapped: 3, issues: [] },
    };
    ctx.props = { scenes: [] } as any;
    await writeSummary(ctx);
    const md = readFileSync(path.join(outDir, "summary.md"), "utf8");
    expect(md).toContain("Voice fallback: elevenlabs-fal -> edge (fal 503)");
    expect(md).toContain("hookPattern");
    expect(md).toContain("Visuals");
    expect(md).toContain("flat");
    expect(existsSync(path.join(outDir, "summary.md"))).toBe(true);
  });
});

describe("gate registry", () => {
  it("buildGates returns lint, variation, similarity, citations, checker with exit codes 10, 11, 11, 10, 10", () => {
    const gates = buildGates(ctxFor(mkdtempSync(path.join(tmpdir(), "pe-g-"))));
    expect(gates.map((g) => g.name)).toEqual(["lint", "variation", "similarity", "citations", "checker"]);
    expect(gates.map((g) => g.exitCode)).toEqual([10, 11, 11, 10, 10]);
  });

  it("every non-lint gate passes the fixture script under the fixture plan", async () => {
    const ctx = ctxFor(mkdtempSync(path.join(tmpdir(), "pe-g-")));
    ctx.plan = VariationPlanSchema.parse(readJson(path.join(FX, "plan.json")));
    // The checker gate (plan 02-12) calls the LLM: answer with the canned pass review.
    ctx.deps.llm = { parse: async (req: any) => req.schema.parse(readJson(path.join(FX, "llm-factcheck-pass.json"))) };
    const llm = readJson(path.join(FX, "llm-script.json"));
    const script = scriptLlmToScript(llm, ctx.topic, ctx.plan);
    const gates = buildGates(ctx).filter((g) => g.name !== "lint");
    for (const g of gates) {
      const res = await g.check({ attempt: 1, llm, script });
      expect(res.status, g.name).toBe("pass");
      expect(res.issues).toEqual([]);
    }
  });

  it("the lint gate asks for a rewrite on a 300-character script", async () => {
    const ctx = ctxFor(mkdtempSync(path.join(tmpdir(), "pe-g-")));
    const llm = readJson(path.join(FX, "llm-script.json"));
    const per = Math.floor(300 / llm.beats.length);
    for (const b of llm.beats) b.narration = "a".repeat(per - 1) + ".";
    const lint = buildGates(ctx)[0];
    const res = await lint.check({ attempt: 1, llm, script: {} as any });
    expect(res.status).toBe("rewrite");
    expect(res.issues.some((i: string) => i.startsWith("length"))).toBe(true);
  });
});
