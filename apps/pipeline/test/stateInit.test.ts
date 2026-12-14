import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OpsStateSchema, TopicsFileSchema } from "@pe/core";
import { STATE_PATH_ALLOWLIST, selectNextTopic } from "@pe/state";
import { buildStateSeed } from "../src/commands/state-init";
import { appendSummary, setOutput } from "../src/ops/ghOutput";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const dataDir = path.join(root, "data");
const PARKED = ["talk-to-pets-like-people", "pushing-your-chair-in", "never-post-photos"];

function walk(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p, base) : [path.relative(base, p)];
  });
}

async function seed(): Promise<string> {
  const out = path.join(mkdtempSync(path.join(os.tmpdir(), "pe-seed-")), "state");
  await buildStateSeed(dataDir, out, { date: "2026-12-14" });
  return out;
}

describe("buildStateSeed", () => {
  it("parks the three weak topics and leaves every other topic byte-identical", async () => {
    const out = await seed();
    const orig = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(dataDir, "topics.json"), "utf8"))).topics;
    const next = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(out, "topics.json"), "utf8"))).topics;
    expect(next).toHaveLength(orig.length);
    for (const [i, t] of next.entries()) {
      if (PARKED.includes(t.slug)) {
        expect(t.failedAttempts).toBe(3);
        expect(t.lastFailure?.reason.startsWith("parked: weak sourcing (D-08)")).toBe(true);
      } else {
        expect(JSON.stringify(t)).toBe(JSON.stringify(orig[i]));
      }
    }
  });

  it("writes ops, history and scaffolding files", async () => {
    const out = await seed();
    const ops = OpsStateSchema.parse(JSON.parse(readFileSync(path.join(out, "ops.json"), "utf8")));
    expect(ops.tokenMintedAt).toBe("2026-12-02T12:28:00.000Z");
    expect(readFileSync(path.join(out, "history.json"), "utf8")).toBe(readFileSync(path.join(dataDir, "history.json"), "utf8"));
    expect(readFileSync(path.join(out, ".gitignore"), "utf8")).toContain("*.mp4");
    for (const f of ["runs/.gitkeep", "ledger/.gitkeep", "README.md"]) expect(walk(out)).toContain(f);
  });

  it("only writes allowlisted paths", async () => {
    for (const f of walk(await seed())) expect(STATE_PATH_ALLOWLIST.some((r) => r.test(f)), f).toBe(true);
  });

  it("never auto-selects a parked slug across 30 dates", async () => {
    const out = await seed();
    const topics = TopicsFileSchema.parse(JSON.parse(readFileSync(path.join(out, "topics.json"), "utf8"))).topics;
    for (let d = 1; d <= 30; d++) {
      const date = `2027-01-${String(d).padStart(2, "0")}`;
      const t = selectNextTopic(topics, [], { date, seed: date });
      expect(PARKED).not.toContain(t.slug);
    }
  });

  it("throws if a parked slug is missing from the source topics", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "pe-seed-src-"));
    const raw = JSON.parse(readFileSync(path.join(dataDir, "topics.json"), "utf8"));
    raw.topics = raw.topics.filter((t: { slug: string }) => t.slug !== "never-post-photos");
    writeFileSync(path.join(dir, "topics.json"), JSON.stringify(raw));
    writeFileSync(path.join(dir, "history.json"), readFileSync(path.join(dataDir, "history.json")));
    await expect(buildStateSeed(dir, path.join(dir, "out"), { date: "2026-12-14" })).rejects.toThrow(/never-post-photos/);
  });
});

describe("ghOutput", () => {
  it("setOutput rejects newlines and writes key=value", () => {
    const f = path.join(mkdtempSync(path.join(os.tmpdir(), "pe-gho-")), "out");
    writeFileSync(f, "");
    process.env.GITHUB_OUTPUT = f;
    try {
      expect(() => setOutput("k", "a\nb=c")).toThrow(/newline/);
      setOutput("cleared", "true");
      expect(readFileSync(f, "utf8")).toBe("cleared=true\n");
    } finally {
      delete process.env.GITHUB_OUTPUT;
    }
  });

  it("appendSummary redacts HC_PING_URL", () => {
    const f = path.join(mkdtempSync(path.join(os.tmpdir(), "pe-ghs-")), "sum");
    writeFileSync(f, "");
    process.env.GITHUB_STEP_SUMMARY = f;
    process.env.HC_PING_URL = ["https://hc-ping", ".com/", "fake-ping-id-for-test"].join("");
    try {
      appendSummary(`ping ${process.env.HC_PING_URL} done`);
      const text = readFileSync(f, "utf8");
      expect(text).not.toContain("hc-ping.com");
      expect(text).toContain("***");
    } finally {
      delete process.env.GITHUB_STEP_SUMMARY;
      delete process.env.HC_PING_URL;
    }
  });
});
