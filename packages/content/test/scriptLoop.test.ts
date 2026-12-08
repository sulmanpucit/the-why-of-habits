import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ScriptLlmSchema, VariationPlanSchema } from "@pe/core";
import { LlmUnusableError } from "../src/llm";
import { scriptLlmToScript } from "../src/mapScript";
import { runScriptLoop, type GateResult, type ScriptGate } from "../src/scriptLoop";
import { topic } from "./helpers";

const root = path.resolve(__dirname, "../../..");
const llm = ScriptLlmSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/llm-script.json"), "utf8")));
const plan = VariationPlanSchema.parse(JSON.parse(readFileSync(path.join(root, "fixtures/dry-run/plan.json"), "utf8")));
const toScript = (l: typeof llm) => scriptLlmToScript(l, topic, plan);

function gate(name: string, exitCode: number, results: GateResult[]): ScriptGate {
  let i = 0;
  return { name, exitCode, check: async () => results[Math.min(i++, results.length - 1)] };
}
const pass: GateResult = { status: "pass", issues: [] };

describe("runScriptLoop", () => {
  it("drops surplus visuals automatically", () => {
    const extra = structuredClone(llm);
    extra.beats[0].visuals.push(structuredClone(extra.beats[0].visuals[0]!));
    expect(() => toScript(extra)).not.toThrow();
  });

  it("repairs a visual shortfall in the same attempt without using one up", async () => {
    const short = structuredClone(llm);
    short.beats[0].visuals = [];
    const generate = vi.fn().mockResolvedValueOnce(short).mockResolvedValueOnce(llm);
    const r = await runScriptLoop({ generate, toScript, gates: [gate("a", 10, [pass])] });
    expect(r.ok && r.attempts).toBe(1);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][2]).toBe(short);
    expect(generate.mock.calls[1][0][0]).toMatch(/^\[map\] mapping: beat 0 has 0 visuals/);
  });

  it("passes on attempt 1", async () => {
    const generate = vi.fn().mockResolvedValue(llm);
    const r = await runScriptLoop({ generate, toScript, gates: [gate("a", 10, [pass])] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.attempts).toBe(1);
  });

  it("rewrite then pass feeds issues back", async () => {
    const generate = vi.fn().mockResolvedValue(llm);
    const g = gate("lint", 10, [{ status: "rewrite", issues: ["too long"] }, pass]);
    const r = await runScriptLoop({ generate, toScript, gates: [g] });
    expect(r.ok && r.attempts).toBe(2);
    expect(generate.mock.calls[0][0]).toEqual([]);
    expect(generate.mock.calls[1][0]).toEqual(["[lint] too long"]);
    expect(generate.mock.calls[0][2]).toBeUndefined();
    expect(generate.mock.calls[1][2]).toBe(llm);
    expect(r.gateLog).toEqual([
      { attempt: 1, gate: "lint", status: "rewrite", issues: ["too long"] },
      { attempt: 2, gate: "lint", status: "pass", issues: [] },
    ]);
  });

  it("exhausts after 5 attempts with last failing gate exit code", async () => {
    const generate = vi.fn().mockResolvedValue(llm);
    const g1 = gate("lint", 10, [pass]);
    const g2 = gate("fact", 11, [{ status: "rewrite", issues: ["x"] }]);
    const r = await runScriptLoop({ generate, toScript, gates: [g1, g2] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("exhausted");
      expect(r.exitCode).toBe(11);
      expect(r.attempts).toBe(5);
      expect(r.gate).toBe("fact");
    }
    expect(generate).toHaveBeenCalledTimes(5);
  });

  it("reject ends immediately", async () => {
    const generate = vi.fn().mockResolvedValue(llm);
    const r = await runScriptLoop({ generate, toScript, gates: [gate("fact", 12, [{ status: "reject", issues: ["bad"] }])] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("reject");
      expect(r.exitCode).toBe(12);
      expect(r.attempts).toBe(1);
    }
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("after a failure, cheap gates still run and their issues are combined; expensive gates are skipped", async () => {
    const generate = vi.fn().mockResolvedValue(llm);
    const second = { name: "b", exitCode: 11, check: vi.fn().mockResolvedValue({ status: "rewrite", issues: ["j"] }) } as ScriptGate;
    const costly = { name: "c", exitCode: 10, expensive: true, check: vi.fn().mockResolvedValue(pass) } as ScriptGate;
    const r = await runScriptLoop({
      generate,
      toScript,
      gates: [gate("a", 10, [{ status: "rewrite", issues: ["i"] }, pass]), second, costly],
      maxAttempts: 2,
    });
    expect(second.check).toHaveBeenCalled();
    expect(costly.check).not.toHaveBeenCalled();
    expect(generate.mock.calls[1][0]).toEqual(["[a] i", "[b] j"]);
    expect(!r.ok && r.gate).toBe("b");
  });

  it("LlmUnusableError counts as a failed attempt", async () => {
    const generate = vi
      .fn()
      .mockRejectedValueOnce(new LlmUnusableError("refused", "refusal"))
      .mockResolvedValue(llm);
    const r = await runScriptLoop({ generate, toScript, gates: [gate("a", 10, [pass])] });
    expect(r.ok && r.attempts).toBe(2);
    expect(r.gateLog[0]).toMatchObject({ attempt: 1, gate: "llm", status: "rewrite" });
  });

  it("collects gate data", async () => {
    const generate = vi.fn().mockResolvedValue(llm);
    const r = await runScriptLoop({ generate, toScript, gates: [gate("a", 10, [{ status: "pass", issues: [], data: { n: 1 } }])] });
    expect(r.ok && r.gateData).toEqual({ a: { n: 1 } });
  });
});
