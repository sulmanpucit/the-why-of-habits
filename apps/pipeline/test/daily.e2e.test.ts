// Acceptance test for the daily render command: bounded topic rollover (OPS-02, OPS-04, D-05, D-10).
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OpsResultSchema, RunManifestSchema } from "@pe/core";
import { countUsableTopics } from "@pe/state";
import { EXIT_NAMES } from "../src/dryrun/types";
import { runDaily } from "../src/commands/daily";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const CHAIR = "pushing-your-chair-in";
const DATE = "2026-12-14";
const SLUGS = ["daily-topic-a", "daily-topic-b", "daily-topic-c", "daily-topic-d", "daily-topic-e"];

type FactcheckFn = (n: number) => string;

function setup(opts: { factcheck?: FactcheckFn; audio?: (input: any) => Promise<any> } = {}) {
  const stateDir = mkdtempSync(path.join(tmpdir(), "pe-daily-state-"));
  const outRoot = mkdtempSync(path.join(tmpdir(), "pe-daily-out-"));
  const resultPath = path.join(mkdtempSync(path.join(tmpdir(), "pe-daily-res-")), "render.json");

  // Several queued topics that all reuse the chair topic's sources so the shared fixtures apply.
  const chair = readJson(path.join(ROOT, "data/topics.json")).topics.find((t: any) => t.slug === CHAIR);
  const topics = SLUGS.map((slug, i) => ({
    ...structuredClone(chair),
    slug,
    order: i + 1,
    conceptKey: slug,
    concept: `distinct concept ${slug} ${"xyz".repeat(i + 1)}`,
    family: null,
    status: "queued",
  }));
  writeFileSync(path.join(stateDir, "topics.json"), JSON.stringify({ version: 1, topics }, null, 2));
  writeFileSync(path.join(stateDir, "history.json"), JSON.stringify({ version: 1, records: [] }, null, 2));

  let factchecks = 0;
  const llm = {
    async parse(req: any) {
      if (req.purpose === "script") return readJson(path.join(FX, "llm-script.json"));
      if (req.purpose === "factcheck") {
        const file = (opts.factcheck ?? (() => "llm-factcheck-pass.json"))(factchecks++);
        return readJson(path.join(FX, file));
      }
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
    opts.audio ??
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
  const render = async (_props: any, o: any) => {
    writeFileSync(o.out, "fake");
  };
  const qa = async () => ({ passed: true, checks: [] });
  const options = {
    date: DATE,
    stateDir,
    outRoot,
    mode: "live" as const,
    maxTopics: 3,
    offline: false,
    concurrency: 2,
    resultPath,
    planOverride: readJson(path.join(FX, "plan.json")),
  };
  return { stateDir, outRoot, resultPath, options, deps: { llm, fetch: fakeFetch, audio, render, qa, log: () => {} } };
}

const manifestOf = (stateDir: string, date = DATE) =>
  RunManifestSchema.parse(readJson(path.join(stateDir, "runs", date, "manifest.json")));
const topicOf = (stateDir: string, slug: string) =>
  readJson(path.join(stateDir, "topics.json")).topics.find((t: any) => t.slug === slug);

describe("daily render command (OPS-02, OPS-04, D-05)", { timeout: 60_000 }, () => {
  it("(A) renders the first topic, writes the manifest and a success-record, records nothing", async () => {
    const t = setup();
    const before = ["topics.json", "history.json"].map((f) => readFileSync(path.join(t.stateDir, f)));
    const res = await runDaily(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    expect(res.cleared).toBe(true);
    const m = manifestOf(t.stateDir);
    expect(m.status).toBe("rendered");
    expect(m.topicAttempts.length).toBe(1);
    expect(m.cleared).toBe(true);
    expect(res.clearedOutDir).toBeTruthy();
    const rec = readJson(path.join(res.clearedOutDir!, "success-record.json"));
    expect(rec.kind).toBe("success");
    const after = ["topics.json", "history.json"].map((f) => readFileSync(path.join(t.stateDir, f)));
    expect(after[0].equals(before[0])).toBe(true);
    expect(after[1].equals(before[1])).toBe(true);
    expect(topicOf(t.stateDir, m.slug!).status).toBe("queued");
  });

  it("(A2) dry mode ends dry-complete", async () => {
    const t = setup();
    const res = await runDaily({ ...t.options, mode: "dry" }, t.deps);
    expect(res.exitCode).toBe(0);
    expect(manifestOf(t.stateDir).status).toBe("dry-complete");
  });

  it("(B) a hard reject rolls over to the next topic", async () => {
    const t = setup({ factcheck: (n) => (n === 0 ? "llm-factcheck-reject.json" : "llm-factcheck-pass.json") });
    const res = await runDaily(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    const m = manifestOf(t.stateDir);
    expect(m.topicAttempts.length).toBe(2);
    expect(m.topicAttempts[0].exitCode).toBe(10);
    expect(m.topicAttempts[0].slug).not.toBe(m.topicAttempts[1].slug);
    expect(topicOf(t.stateDir, m.topicAttempts[0].slug).status).toBe("rejected");
    expect(m.cleared).toBe(true);
  });

  it("(C) caps at three topics and reports exhausted", async () => {
    const t = setup({ factcheck: () => "llm-factcheck-reject.json" });
    const res = await runDaily(t.options, t.deps);
    expect(res.exitCode).toBe(10);
    const m = manifestOf(t.stateDir);
    expect(m.topicAttempts.length).toBe(3);
    expect(m.status).toBe("exhausted");
    expect(m.cleared).toBe(false);
    for (const a of m.topicAttempts) expect(topicOf(t.stateDir, a.slug).status).toBe("rejected");
  });

  it("(D) a voices failure (13) stops immediately with no rollover", async () => {
    const t = setup({
      audio: async () => {
        const e = new Error("no voice");
        e.name = "TtsUnavailableError";
        throw e;
      },
    });
    const res = await runDaily(t.options, t.deps);
    expect(res.exitCode).toBe(13);
    const m = manifestOf(t.stateDir);
    expect(m.topicAttempts.length).toBe(1);
    expect(m.topicAttempts[0].exitCode).toBe(13);
    expect(m.status).toBe("failed");
  });

  it("(E) topics rendered and awaiting publish are never re-selected", async () => {
    const t = setup();
    const prev = {
      version: 1,
      date: "2026-12-13",
      mode: "live",
      status: "rendered",
      topicAttempts: [],
      cleared: true,
      slug: SLUGS[0],
      updatedAt: "2026-12-13T05:00:00.000Z",
    };
    mkdirSync(path.join(t.stateDir, "runs", "2026-12-13"), { recursive: true });
    writeFileSync(path.join(t.stateDir, "runs", "2026-12-13", "manifest.json"), JSON.stringify(prev));
    const res = await runDaily(t.options, t.deps);
    expect(res.exitCode).toBe(0);
    expect(manifestOf(t.stateDir).slug).not.toBe(SLUGS[0]);
    expect(manifestOf(t.stateDir).topicAttempts.every((a) => a.slug !== SLUGS[0])).toBe(true);
  });

  it("(F) reports the usable queued topic count in the result and manifest", async () => {
    const t = setup({ factcheck: (n) => (n === 0 ? "llm-factcheck-reject.json" : "llm-factcheck-pass.json") });
    const prev = {
      version: 1,
      date: "2026-12-13",
      mode: "live",
      status: "rendered",
      topicAttempts: [],
      cleared: true,
      slug: SLUGS[0],
      updatedAt: "2026-12-13T05:00:00.000Z",
    };
    mkdirSync(path.join(t.stateDir, "runs", "2026-12-13"), { recursive: true });
    writeFileSync(path.join(t.stateDir, "runs", "2026-12-13", "manifest.json"), JSON.stringify(prev));
    const res = await runDaily(t.options, t.deps);
    const topics = readJson(path.join(t.stateDir, "topics.json")).topics;
    const expected = countUsableTopics(topics, [], DATE, new Set([SLUGS[0]]));
    expect(expected).toBe(SLUGS.length - 2); // one pending, one rejected
    expect(res.usableTopics).toBe(expected);
    expect(manifestOf(t.stateDir).usableTopics).toBe(expected);
  });

  it("(G) never imports a publisher (OPS-08)", () => {
    const src = readFileSync(path.join(ROOT, "apps/pipeline/src/commands/daily.ts"), "utf8");
    expect(src).not.toContain("@pe/publishers");
  });

  it("(H) writes a valid ops result file", async () => {
    const t = setup({ factcheck: () => "llm-factcheck-reject.json" });
    const res = await runDaily(t.options, t.deps);
    const r = OpsResultSchema.parse(readJson(t.resultPath));
    expect(r.job).toBe("render");
    expect(r.exitCode).toBe(res.exitCode);
    expect(r.exitName).toBe(EXIT_NAMES[res.exitCode]);
  });
});
