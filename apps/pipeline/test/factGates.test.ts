// Fail-closed regression tests for the deterministic fact gates (plan 02-09).
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runDryRun } from "../src/dryrun/run";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const SLUG = "pushing-your-chair-in";
const DATE = "2026-12-03";

function setup(scriptFile = "llm-script.json", fetchOverride?: (url: string) => Response | undefined) {
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-fact-state-"));
  const outRoot = mkdtempSync(path.join(tmpdir(), "pe-fact-out-"));
  for (const f of ["topics.json", "history.json"]) copyFileSync(path.join(ROOT, "data", f), path.join(stateDir, f));
  const prompts: string[] = [];
  let generateCalls = 0;
  const llm = {
    async parse(req: any) {
      if (req.purpose === "script") {
        generateCalls++;
        prompts.push(req.user);
        return readJson(path.join(FX, scriptFile));
      }
      if (req.purpose === "factcheck") return readJson(path.join(FX, "llm-factcheck-pass.json"));
      throw new Error(`unexpected purpose ${req.purpose}`);
    },
  };
  const fetchCalls: string[] = [];
  const fakeFetch = async (input: any) => {
    const u = String(input);
    fetchCalls.push(u);
    const o = fetchOverride?.(u);
    if (o) return o;
    const i = u.indexOf("api.crossref.org/works/");
    if (i >= 0) {
      const doi = decodeURIComponent(u.slice(i + "api.crossref.org/works/".length).split("?")[0]!);
      const file = path.join(FX, "crossref", `${doi.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`);
      if (existsSync(file)) return new Response(readFileSync(file, "utf8"), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  let audioCalls = 0;
  const audio = async (input: any) => {
    audioCalls++;
    copyFileSync(path.join(FX, "narration.mp3"), path.join(input.outDir, "narration.mp3"));
    copyFileSync(path.join(FX, "narration.mp3"), path.join(input.outDir, "mix.m4a"));
    const w = readJson(path.join(FX, "words.json"));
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
  const render = async (_props: any, opts: any) => writeFileSync(opts.out, "fake");
  const qa = async () => ({ passed: true, checks: [] });
  const options = {
    topic: SLUG,
    date: DATE,
    record: false,
    stateDir,
    outRoot,
    offline: false,
    concurrency: 2,
    planOverride: readJson(path.join(FX, "plan.json")),
  };
  const deps = { llm, fetch: fakeFetch as typeof fetch, audio, render, qa, log: () => {} };
  return {
    stateDir,
    outRoot,
    outDir: path.join(outRoot, `${DATE}-${SLUG}`),
    prompts,
    fetchCalls,
    generateCalls: () => generateCalls,
    audioCalls: () => audioCalls,
    deps,
    options,
  };
}

const topicIn = (stateDir: string) => readJson(path.join(stateDir, "topics.json")).topics.find((x: any) => x.slug === SLUG);

describe("fact gates in the dry run (FACT-02, FACT-03, FACT-04, SCRIPT-04)", () => {
  it("(a) the canned fixture clears and records verified sources", async () => {
    const t = setup();
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    expect(res.cleared).toBe(true);
    const fc = readJson(path.join(t.outDir, "factcheck.json"));
    expect(fc.verifiedSources).toEqual(
      expect.arrayContaining([expect.objectContaining({ index: 0, doi: "10.1037/0022-3514.58.6.1015" })]),
    );
  });

  it("(a2) the writer prompt carries the verified abstracts and no DOI is fetched twice", async () => {
    const t = setup();
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    expect(t.prompts[0]).toContain("Abstract:");
    expect(t.prompts[0]).toContain("Evidence rule:");
    const cache = readJson(path.join(ROOT, "data/citation-cache.json")).entries as Record<string, { abstract: string | null }>;
    const dois = new Set<string>(topicIn(t.stateDir).sources.map((s: any) => String(s.doi).toLowerCase()));
    const stored = Object.entries(cache).find(([k, e]) => dois.has(k.toLowerCase()) && e.abstract)?.[1].abstract;
    if (stored) expect(t.prompts.join("\n")).toContain(stored.replace(/<[^>]*>/g, "[removed tag]"));
    const counts = new Map<string, number>();
    for (const u of t.fetchCalls.filter((x) => x.includes("api.crossref.org/works/"))) {
      const doi = decodeURIComponent(u.split("api.crossref.org/works/")[1]!.split("?")[0]!);
      counts.set(doi, (counts.get(doi) ?? 0) + 1);
    }
    for (const n of counts.values()) expect(n).toBe(1);
  });

  it("(b) a myth-asserting script is rejected once, before any voice or render", async () => {
    const t = setup("llm-script-myth.json");
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(10);
    expect(res.cleared).toBe(false);
    expect(t.generateCalls()).toBe(1);
    expect(t.audioCalls()).toBe(0);
    expect(existsSync(path.join(t.outDir, "narration.mp3"))).toBe(false);
    expect(existsSync(path.join(t.outDir, "video.mp4"))).toBe(false);
    const run = readJson(path.join(t.outDir, "run.json"));
    expect(run.gateLog.some((g: any) => g.gate === "lint" && g.status === "reject")).toBe(true);
  });

  it("(c) a medical script is rewritten with care feedback and exhausts after 5 attempts", async () => {
    const t = setup("llm-script-medical.json");
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(10);
    expect(t.generateCalls()).toBe(5);
    const run = readJson(path.join(t.outDir, "run.json"));
    expect(run.attempts).toBe(5);
    expect(readFileSync(path.join(t.outDir, "summary.md"), "utf8")).toContain("exhausted");
    for (const p of t.prompts.slice(1)) {
      expect(p).toContain("Fix these issues");
      expect(p).toContain("care:");
    }
    expect(t.audioCalls()).toBe(0);
  });

  it("(d) fails closed when Crossref throttles and the cache is empty", async () => {
    const t = setup("llm-script.json", (u) => (u.includes("api.crossref.org") ? new Response("", { status: 429 }) : undefined));
    const empty = path.join(t.stateDir, "..", `${path.basename(t.stateDir)}-empty-cache.json`);
    writeFileSync(empty, JSON.stringify({ version: 1, entries: {} }));
    const res = await runDryRun({ ...t.options, citationCachePath: empty }, t.deps);
    expect(res.exitCode).toBe(10);
    expect(res.cleared).toBe(false);
    expect(t.audioCalls()).toBe(0);
    const run = readJson(path.join(t.outDir, "run.json"));
    const cit = run.gateLog.find((g: any) => g.gate === "citations");
    expect(cit.status).toBe("reject");
    expect(cit.issues).toContain("citation verification unavailable");
    expect(t.fetchCalls.some((u) => u.includes("api.crossref.org"))).toBe(true);
  });

  it("(e) record:true with a myth marks the topic rejected (hard reject)", async () => {
    const t = setup("llm-script-myth.json");
    const res = await runDryRun({ ...t.options, record: true }, t.deps);
    expect(res.exitCode).toBe(10);
    const topic = topicIn(t.stateDir);
    expect(topic.status).toBe("rejected");
    expect(topic.rejectReason.startsWith("factcheck-reject")).toBe(true);
  });

  it("(f) record:true with a medical script leaves the topic queued with one failure", async () => {
    const t = setup("llm-script-medical.json");
    const res = await runDryRun({ ...t.options, record: true }, t.deps);
    expect(res.exitCode).toBe(10);
    const topic = topicIn(t.stateDir);
    expect(topic.status).toBe("queued");
    expect(topic.failedAttempts).toBe(1);
    expect(topic.lastFailure.reason.startsWith("lint")).toBe(true);
  });
});
