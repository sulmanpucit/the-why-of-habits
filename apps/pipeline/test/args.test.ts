import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FactcheckLlmSchema, ScriptLlmSchema } from "@pe/core";
import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/args";
import { OfflineLlm, OFFLINE_PLAN_PATH, offlineFetch } from "../src/dryrun/offline";

const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const FX = path.join(ROOT, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

const req = (purpose: "script" | "factcheck", schema: { parse(v: unknown): any }) => ({
  purpose,
  model: "m",
  system: "s",
  user: "u",
  schema,
  effort: "low" as const,
  maxTokens: 1,
});

describe("parseArgs", () => {
  it("treats declared booleans as value-less flags", () => {
    expect(parseArgs(["--record", "--topic", "x"], { booleans: ["record"] })).toEqual({ record: "true", topic: "x" });
    expect(parseArgs(["--topic", "x", "--offline"], { booleans: ["offline", "record"] })).toEqual({
      topic: "x",
      offline: "true",
    });
  });

  it("still requires values for every other flag", () => {
    expect(() => parseArgs(["--dir"])).toThrow("Missing value for --dir");
    expect(() => parseArgs(["--dir", "--record"], { booleans: ["record"] })).toThrow("Missing value for --dir");
    expect(parseArgs(["--dir", "a"])).toEqual({ dir: "a" });
  });
});

describe("offline adapters", () => {
  it("OfflineLlm serves the canned script and fact-check, validated by the request schema", async () => {
    const llm = new OfflineLlm();
    expect(await llm.parse(req("script", ScriptLlmSchema))).toEqual(
      ScriptLlmSchema.parse(readJson(path.join(FX, "llm-script.json"))),
    );
    expect(await llm.parse(req("factcheck", FactcheckLlmSchema))).toEqual(
      FactcheckLlmSchema.parse(readJson(path.join(FX, "llm-factcheck-pass.json"))),
    );
    await expect(llm.parse(req("script", { parse: () => { throw new Error("schema mismatch"); } }))).rejects.toThrow();
  });

  it("offlineFetch serves Crossref fixtures and 404s everything else", async () => {
    const ok = await offlineFetch("https://api.crossref.org/works/10.1037%2F0022-3514.58.6.1015");
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual(readJson(path.join(FX, "crossref/10_1037_0022_3514_58_6_1015.json")));
    expect((await offlineFetch("https://api.crossref.org/works/10.9999/nope")).status).toBe(404);
    expect((await offlineFetch("https://example.com/")).status).toBe(404);
  });

  it("OFFLINE_PLAN_PATH points at the plan fixture", () => {
    expect(OFFLINE_PLAN_PATH).toBe("fixtures/dry-run/plan.json");
  });
});
