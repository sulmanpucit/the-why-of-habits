// Acceptance test for the whole dry run (OPS-08). Runs unconditionally since plan 02-06.
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const SLUG = "pushing-your-chair-in";
const DATE = "2026-12-03";

function listTs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listTs(p));
    else if (p.endsWith(".ts")) out.push(p);
  }
  return out;
}

function setup(audioOverride?: (input: any) => Promise<any>) {
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-state-"));
  const outRoot = mkdtempSync(path.join(tmpdir(), "pe-out-"));
  for (const f of ["topics.json", "history.json"]) copyFileSync(path.join(ROOT, "data", f), path.join(stateDir, f));
  const requests: any[] = [];
  const renders: any[] = [];
  const llm = {
    async parse(req: any) {
      requests.push(req);
      if (req.purpose === "script") return readJson(path.join(FX, "llm-script.json"));
      if (req.purpose === "factcheck") return readJson(path.join(FX, "llm-factcheck-pass.json"));
      throw new Error(`unexpected purpose ${req.purpose}`);
    },
  };
  const fakeFetch = async (url: any) => {
    const u = String(url);
    const i = u.indexOf("api.crossref.org/works/");
    if (i >= 0) {
      const doi = decodeURIComponent(u.slice(i + "api.crossref.org/works/".length).split("?")[0]);
      const file = path.join(FX, "crossref", `${doi.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`);
      if (existsSync(file)) return new Response(readFileSync(file, "utf8"), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  const audio =
    audioOverride ??
    (async (input: any) => {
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
    });
  const render = async (props: any, opts: any) => {
    renders.push(props);
    writeFileSync(opts.out, "fake");
  };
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
  return { stateDir, outRoot, requests, renders, deps: { llm, fetch: fakeFetch, audio, render, qa, log: () => {} }, options };
}

describe("dry run end to end (OPS-08)", { timeout: 20_000 }, () => {
  it("(a) happy path writes every artifact and leaves state untouched", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup();
    const before = ["topics.json", "history.json"].map((f) => readFileSync(path.join(t.stateDir, f)));
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    expect(res.cleared).toBe(true);
    const outDir = path.join(t.outRoot, `${DATE}-${SLUG}`);
    for (const f of [
      "plan.json", "script.json", "factcheck.json", "words.json", "props.json",
      "video.mp4", "qa.json", "metadata.json", "run.json", "summary.md",
    ]) {
      expect(existsSync(path.join(outDir, f)), f).toBe(true);
    }
    const meta = readJson(path.join(outDir, "metadata.json"));
    expect(meta.title).toBe("Why do people push their chair in when they leave?");
    expect(meta.title.length).toBeLessThan(100);
    expect(meta.description).toContain("General psychology, not medical advice.");
    expect(meta.description).toContain("Series: Everyday Autopilot");
    expect(meta.description).toContain("doi.org/10.1037/0022-3514.58.6.1015");
    expect(meta.hashtags.length).toBeGreaterThanOrEqual(3);
    expect(meta.hashtags.length).toBeLessThanOrEqual(5);
    expect(meta.hashtags[0]).toBe("#Shorts");
    const run = readJson(path.join(outDir, "run.json"));
    expect(run.voice).toBe("Brian");
    expect(run.provider).toBe("elevenlabs-fal");
    expect(t.requests[0].purpose).toBe("script");
    expect(t.requests[0].model).toBe("claude-sonnet-5-5");
    const after = ["topics.json", "history.json"].map((f) => readFileSync(path.join(t.stateDir, f)));
    expect(after[0].equals(before[0])).toBe(true);
    expect(after[1].equals(before[1])).toBe(true);
  });

  it("(b) record:true appends one history record and marks the topic used", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup();
    const res = await runDryRun({ ...t.options, record: true }, t.deps);
    expect(res.exitCode).toBe(0);
    const history = readJson(path.join(t.stateDir, "history.json"));
    const mine = history.records.filter((r: any) => r.slug === SLUG);
    expect(history.records.length).toBe(mine.length);
    expect(mine.length).toBe(1);
    expect(mine[0].mode).toBe("dry");
    expect(mine[0].hookPattern).toBe("contradiction");
    expect(mine[0].voice).toBe("Brian");
    const topics = readJson(path.join(t.stateDir, "topics.json"));
    expect(topics.topics.find((x: any) => x.slug === SLUG).status).toBe("used");
  });

  it("(c) falls back to the edge voice and records it (D-07)", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const base = setup();
    const t = setup(async (input: any) => {
      const r = await base.deps.audio(input);
      return { ...r, provider: "edge", voice: "en-GB-RyanNeural", fallbackFrom: "elevenlabs-fal", fallbackReason: "fal 503" };
    });
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    const outDir = path.join(t.outRoot, `${DATE}-${SLUG}`);
    expect(readJson(path.join(outDir, "run.json")).fallbackFrom).toBe("elevenlabs-fal");
    expect(readFileSync(path.join(outDir, "summary.md"), "utf8")).toContain("fallback");
  });

  it("(d) exits 13 when no voice is available", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup(async () => {
      const e = new Error("no voice");
      e.name = "TtsUnavailableError";
      throw e;
    });
    const res = await runDryRun(t.options, t.deps);
    expect(res.exitCode).toBe(13);
    expect(res.cleared).toBe(false);
    expect(existsSync(path.join(t.outRoot, `${DATE}-${SLUG}`, "video.mp4"))).toBe(false);
  });

  it("(e) never publishes (OPS-08)", () => {
    const dir = path.join(ROOT, "apps/pipeline/src/dryrun");
    const files = listTs(dir);
    expect(existsSync(dir)).toBe(true);
    expect(files.length).toBeGreaterThanOrEqual(1);
    const extra = path.join(ROOT, "apps/pipeline/src/commands/dry-run.ts");
    if (existsSync(extra)) files.push(extra);
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toContain("@pe/publishers");
  });

  it("(f) a hard reject stops before audio and, with record, marks the topic rejected", async () => {
    vi.resetModules();
    vi.doMock("../src/dryrun/gates/index", () => ({
      buildGates: () => [
        {
          name: "checker",
          exitCode: 10,
          check: async () => ({ status: "reject", issues: ["myth asserted as true"] }),
        },
      ],
    }));
    try {
      const { runDryRun } = await import("../src/dryrun/run");
      let audioCalls = 0;
      const t = setup(async () => {
        audioCalls++;
        throw new Error("audio must not run");
      });
      const res = await runDryRun({ ...t.options, record: true }, t.deps);
      expect(res.exitCode).toBe(10);
      expect(res.cleared).toBe(false);
      expect(audioCalls).toBe(0);
      expect(t.renders.length).toBe(0);
      const outDir = path.join(t.outRoot, `${DATE}-${SLUG}`);
      expect(existsSync(path.join(outDir, "run.json"))).toBe(true);
      expect(existsSync(path.join(outDir, "summary.md"))).toBe(true);
      expect(existsSync(path.join(outDir, "metadata.json"))).toBe(false);
      const run = readJson(path.join(outDir, "run.json"));
      expect(run.cleared).toBe(false);
      expect(run.exitCode).toBe(10);
      const topic = readJson(path.join(t.stateDir, "topics.json")).topics.find((x: any) => x.slug === SLUG);
      expect(topic.status).toBe("rejected");
      expect(topic.rejectReason).toBe("factcheck-reject: myth asserted as true");
      expect(readJson(path.join(t.stateDir, "history.json")).records.length).toBe(0);
    } finally {
      vi.doUnmock("../src/dryrun/gates/index");
      vi.resetModules();
    }
  });

  it("(g) an exhausted rewrite loop leaves the topic queued and records the failure", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup();
    const short = readJson(path.join(FX, "llm-script.json"));
    for (const b of short.beats) {
      b.narration = "Too short.";
      b.visuals = b.visuals.slice(0, 1); // keep the 1-sentence/1-visual contract so lint is what fails
    }
    let calls = 0;
    t.deps.llm = {
      async parse(req: any) {
        t.requests.push(req);
        if (req.purpose === "script") {
          calls++;
          return structuredClone(short);
        }
        return readJson(path.join(FX, "llm-factcheck-pass.json"));
      },
    };
    const res = await runDryRun({ ...t.options, record: true }, t.deps);
    expect(res.exitCode).toBe(10);
    expect(res.cleared).toBe(false);
    expect(calls).toBe(5);
    expect(t.renders.length).toBe(0);
    const topic = readJson(path.join(t.stateDir, "topics.json")).topics.find((x: any) => x.slug === SLUG);
    expect(topic.status).toBe("queued");
    expect(topic.failedAttempts).toBe(1);
    expect(topic.lastFailure.date).toBe(DATE);
    expect(topic.lastFailure.reason.startsWith("lint")).toBe(true);
    expect(readJson(path.join(t.stateDir, "history.json")).records.length).toBe(0);
  });

  it("(h) offline together with record is a usage error (exit 2) and does no work", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup();
    const res = await runDryRun({ ...t.options, offline: true, record: true }, t.deps);
    expect(res.exitCode).toBe(2);
    expect(res.cleared).toBe(false);
    expect(t.requests.length).toBe(0);
    expect(readdirSync(t.outRoot)).toEqual([]);
  });

  it("(i) a failed QA report exits 12, is not cleared, and still writes metadata", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup();
    t.deps.qa = async () => ({ passed: false, checks: [{ id: "duration", passed: false, detail: "too long" }] });
    const res = await runDryRun({ ...t.options, record: true }, t.deps);
    expect(res.exitCode).toBe(12);
    expect(res.cleared).toBe(false);
    const outDir = path.join(t.outRoot, `${DATE}-${SLUG}`);
    expect(existsSync(path.join(outDir, "metadata.json"))).toBe(true);
    expect(readJson(path.join(outDir, "run.json")).qaPassed).toBe(false);
    expect(readJson(path.join(t.stateDir, "history.json")).records.length).toBe(0);
  });

  it("(j) an offline run is never cleared even when everything passes", async () => {
    const { runDryRun } = await import("../src/dryrun/run");
    const t = setup();
    const res = await runDryRun({ ...t.options, offline: true }, t.deps);
    expect(res.exitCode).toBe(0);
    expect(res.cleared).toBe(false);
    const run = readJson(path.join(t.outRoot, `${DATE}-${SLUG}`, "run.json"));
    expect(run.offline).toBe(true);
    expect(run.cleared).toBe(false);
    expect(run.qaPassed).toBe(true);
  });
});
