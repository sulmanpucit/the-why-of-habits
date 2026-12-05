// End-to-end regression tests for the adversarial checker loop (plan 02-12: FACT-01, FACT-05, FACT-06).
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runDryRun } from "../src/dryrun/run";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const fx = (f: string) => readJson(path.join(FX, f));
const DATE = "2026-12-03";
const CHAIR = "pushing-your-chair-in";
const UNVERIFIED_DOI = "10.15195/v4.a22";

type Answer = unknown | ((n: number) => unknown);

function setup(opts: { slug?: string; script?: Answer; checker?: Answer }) {
  const slug = opts.slug ?? CHAIR;
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-loop-state-"));
  const outRoot = mkdtempSync(path.join(tmpdir(), "pe-loop-out-"));
  for (const f of ["topics.json", "history.json"]) copyFileSync(path.join(ROOT, "data", f), path.join(stateDir, f));

  // Citation cache with one background source marked unverified, so FACT-06 has something to exclude.
  const cache = readJson(path.join(ROOT, "data/citation-cache.json"));
  cache.entries[UNVERIFIED_DOI] = { ...cache.entries[UNVERIFIED_DOI], ok: false, reason: "not_found", via: "none" };
  const cachePath = path.join(stateDir, "..", `${path.basename(stateDir)}-cache.json`);
  writeFileSync(cachePath, JSON.stringify(cache));

  const requests: any[] = [];
  let scriptCalls = 0;
  let checkCalls = 0;
  const answer = (a: Answer, n: number) => structuredClone(typeof a === "function" ? (a as (n: number) => unknown)(n) : a);
  const llm = {
    async parse(req: any) {
      requests.push(req);
      if (req.purpose === "script") return req.schema.parse(answer(opts.script ?? fx("llm-script.json"), ++scriptCalls));
      if (req.purpose === "factcheck") return req.schema.parse(answer(opts.checker ?? fx("llm-factcheck-pass.json"), ++checkCalls));
      throw new Error(`unexpected purpose ${req.purpose}`);
    },
  };
  const fakeFetch = (async () => new Response("not found", { status: 404 })) as unknown as typeof fetch;
  let audioCalls = 0;
  const audio = async (input: any) => {
    audioCalls++;
    copyFileSync(path.join(FX, "narration.mp3"), path.join(input.outDir, "narration.mp3"));
    copyFileSync(path.join(FX, "narration.mp3"), path.join(input.outDir, "mix.m4a"));
    const w = fx("words.json");
    const last = w.words[w.words.length - 1].endMs;
    return {
      narrationPath: path.join(input.outDir, "narration.mp3"),
      words: w.words,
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
  const render = async (_props: any, o: any) => writeFileSync(o.out, "fake");
  const qa = async () => ({ passed: true, checks: [] });
  const options = {
    topic: slug,
    date: DATE,
    record: false,
    stateDir,
    outRoot,
    offline: false,
    concurrency: 2,
    planOverride: fx("plan.json"),
    citationCachePath: cachePath,
  };
  return {
    outDir: path.join(outRoot, `${DATE}-${slug}`),
    requests,
    scriptPrompts: () => requests.filter((r) => r.purpose === "script").map((r) => r.user as string),
    audioCalls: () => audioCalls,
    run: () => runDryRun(options, { llm, fetch: fakeFetch, audio, render, qa, log: () => {} }),
  };
}

/** The canned script re-pointed at the opposites-attract myth-check topic, framed as a debunk. */
function debunkScript() {
  const s = fx("llm-script.json");
  // D-17: the title question first (a myth posed as a question), then the twist.
  s.beats[0].narration = "Why do people say opposites attract? Everyone says it, but the research actually says otherwise.";
  s.beats[0].visuals = s.beats[0].visuals.slice(0, 2); // two sentences, two visuals
  s.claims = [
    { ...s.claims[0] },
    { ...s.claims[1], source_index: 0 },
    { ...s.claims[2], source_index: -1 },
  ];
  s.myth_stance = "debunks";
  return s;
}

const stderrSpy = () => vi.spyOn(process.stderr, "write").mockImplementation(() => true);
afterEach(() => vi.restoreAllMocks());

describe("adversarial checker loop (FACT-01, FACT-05, FACT-06)", () => {
  it("(a) a pass clears, cites only verified sources, and uses Sonnet for the check and Haiku for the script", async () => {
    const t = setup({});
    const res = await t.run();
    expect(res.exitCode).toBe(0);
    const meta = readJson(path.join(t.outDir, "metadata.json"));
    expect(meta.description).toContain("https://doi.org/10.1037/0022-3514.58.6.1015");
    expect(meta.description).not.toContain(UNVERIFIED_DOI);
    expect(t.requests.find((r) => r.purpose === "factcheck").model).toBe("claude-sonnet-5-5");
    expect(t.requests.find((r) => r.purpose === "script").model).toBe("claude-haiku-5-5");
    const fc = readJson(path.join(t.outDir, "factcheck.json"));
    expect(fc.checker).toHaveLength(1);
    expect(fc.checker[0]).toMatchObject({ attempt: 1, model: "claude-sonnet-5-5", status: "pass" });
    expect(fc.verifiedSources.map((s: any) => s.doi)).not.toContain(UNVERIFIED_DOI);
  });

  it("(b) rewrite then pass: exit 0 after 2 attempts, checker feedback reaches the writer", async () => {
    const t = setup({ checker: (n: number) => fx(n === 1 ? "llm-factcheck-rewrite.json" : "llm-factcheck-pass.json") });
    const res = await t.run();
    expect(res.exitCode).toBe(0);
    expect(readJson(path.join(t.outDir, "run.json")).attempts).toBe(2);
    const prompts = t.scriptPrompts();
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("checker:");
    expect(prompts[1]).toContain("payoff does not answer the hook");
  });

  it("(c) always rewrite: exhausts after 5 attempts, fails closed with an alert and no TTS spend", async () => {
    const err = stderrSpy();
    const t = setup({ checker: fx("llm-factcheck-rewrite.json") });
    const res = await t.run();
    expect(res.exitCode).toBe(10);
    expect(res.cleared).toBe(false);
    const run = readJson(path.join(t.outDir, "run.json"));
    expect(run.attempts).toBe(5);
    expect(run.cleared).toBe(false);
    const stderr = err.mock.calls.map((c) => String(c[0])).join("");
    expect(stderr).toContain("FACT-CHECK FAILED CLOSED: exhausted after 5 attempt(s) (checker): checker: claim 1 unsupported");
    const md = readFileSync(path.join(t.outDir, "summary.md"), "utf8");
    expect(md.startsWith("## Fact-check failed closed\n\nFACT-CHECK FAILED CLOSED: exhausted after 5 attempt(s) (checker)")).toBe(true);
    expect(t.audioCalls()).toBe(0);
    expect(existsSync(path.join(t.outDir, "narration.mp3"))).toBe(false);
    expect(existsSync(path.join(t.outDir, "metadata.json"))).toBe(false);
  });

  it("(d) the checker reads a myth as asserted: exit 10 after 1 attempt", async () => {
    stderrSpy();
    const t = setup({ checker: fx("llm-factcheck-asserts.json") });
    const res = await t.run();
    expect(res.exitCode).toBe(10);
    expect(readJson(path.join(t.outDir, "run.json")).attempts).toBe(1);
    expect(t.audioCalls()).toBe(0);
  });

  it("(e) a myth-check debunk clears only when the checker also reads it as a debunk (D-15)", async () => {
    const pass = { ...fx("llm-factcheck-pass.json"), myth_stance: "debunks" };
    const ok = setup({ slug: "opposites-attract-myth", script: debunkScript(), checker: pass });
    const r1 = await ok.run();
    expect(r1.exitCode).toBe(0);

    stderrSpy();
    const no = setup({ slug: "opposites-attract-myth", script: debunkScript(), checker: { ...pass, myth_stance: "none" } });
    const r2 = await no.run();
    expect(r2.exitCode).toBe(10);
    const run = readJson(path.join(no.outDir, "run.json"));
    expect(run.attempts).toBe(1);
    expect(run.gateLog.some((g: any) => g.gate === "checker" && g.status === "reject")).toBe(true);
  });

  it("(f) Pitfall 6: a blindly passing checker cannot clear a myth (deterministic lint rejects first)", async () => {
    stderrSpy();
    const t = setup({ script: fx("llm-script-myth.json"), checker: fx("llm-factcheck-pass.json") });
    const res = await t.run();
    expect(res.exitCode).toBe(10);
    expect(res.cleared).toBe(false);
    const run = readJson(path.join(t.outDir, "run.json"));
    expect(run.gateLog.some((g: any) => g.gate === "lint" && g.status === "reject")).toBe(true);
    expect(t.audioCalls()).toBe(0);
  });
});
