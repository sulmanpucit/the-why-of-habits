import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { VariationPlan } from "@pe/core";
import { topic } from "./helpers";
import { AnthropicLlmClient, LlmUnusableError } from "../src/llm";
import { buildScriptPrompt } from "../src/prompts";
import { FACTCHECK_MODEL, SCRIPT_MODEL } from "../src/models";

const plan: VariationPlan = {
  seed: "s",
  archetype: "countdown",
  hookPattern: "number",
  layout: "center-hero",
  accent: "#FF4FD8",
  pacing: { beats: 6, tailMs: 600 },
  loop: true,
  beatShortlist: ["counter", "eye", "kinetic-word", "chain-reaction", "people-group", "grid-fill", "timeline", "toggle-switch"],
  hookBeat: "counter",
  musicTrack: "generated",
};

const req = {
  purpose: "script" as const,
  model: "claude-haiku-5-5",
  system: "sys",
  user: "usr",
  schema: z.object({ a: z.string() }),
  effort: "medium" as const,
  maxTokens: 100,
};

describe("AnthropicLlmClient", () => {
  it("calls messages.parse with output_config and returns parsed_output", async () => {
    const parse = vi.fn().mockResolvedValue({ stop_reason: "end_turn", parsed_output: { a: "x" } });
    const c = new AnthropicLlmClient({ messages: { parse } });
    expect(await c.parse(req)).toEqual({ a: "x" });
    const arg = parse.mock.calls[0][0];
    expect(arg.model).toBe("claude-haiku-5-5");
    expect(arg.max_tokens).toBe(100);
    expect(arg.system).toBe("sys");
    expect(arg.messages).toEqual([{ role: "user", content: "usr" }]);
    expect(arg.output_config.effort).toBe("medium");
    expect(arg.output_config.format).toBeTruthy();
    expect(arg.thinking).toBeUndefined();
  });

  it.each(["refusal", "max_tokens"])("throws LlmUnusableError on %s", async (stop) => {
    const parse = vi.fn().mockResolvedValue({ stop_reason: stop, parsed_output: { a: "x" } });
    const c = new AnthropicLlmClient({ messages: { parse } });
    const err = await c.parse(req).catch((e) => e);
    expect(err).toBeInstanceOf(LlmUnusableError);
    expect(err.stopReason).toBe(stop);
  });

  it("throws on null parsed_output", async () => {
    const parse = vi.fn().mockResolvedValue({ stop_reason: "end_turn", parsed_output: null });
    await expect(new AnthropicLlmClient({ messages: { parse } }).parse(req)).rejects.toBeInstanceOf(LlmUnusableError);
  });

  it("redacts the API key in errors", async () => {
    const prev = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "sk-test-secret-123";
    try {
      const parse = vi.fn().mockRejectedValue(new Error("bad key sk-test-secret-123 here"));
      const err = await new AnthropicLlmClient({ messages: { parse } }).parse(req).catch((e) => e);
      expect(err.message).toContain("***");
      expect(err.message).not.toContain("sk-test-secret-123");
    } finally {
      if (prev === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = prev;
    }
  });
});

describe("models", () => {
  it("default IDs", () => {
    if (!process.env.SCRIPT_MODEL) expect(SCRIPT_MODEL).toBe("claude-haiku-5-5");
    if (!process.env.FACTCHECK_MODEL) expect(FACTCHECK_MODEL).toBe("claude-sonnet-5-5");
  });
});

describe("buildScriptPrompt", () => {
  it("embeds topic, sources, plan details", () => {
    const p = buildScriptPrompt(topic, plan, []);
    expect(p).toContain(topic.title);
    expect(p).toContain("<sources>");
    expect(p).toContain("[0] Keizer, Lindenberg, Steg (2008). The spreading of disorder. Science.");
    expect(p).toContain("Countdown");
    expect(p).toContain("Number opener");
    expect(p).toContain("exactly 6 beats");
    expect(p).toContain("- counter: a number that grows");
    expect(p).toContain("- toggle-switch:");
    expect(p).not.toContain("- object-action:");
    expect(p).toContain("The first visual of beat 0 must be counter.");
    expect(p).toContain("Never use the same type twice in a row.");
    expect(p).toContain("one visual per sentence");
    expect(p).toContain("sentences of 4-12 words");
    expect(p).toContain("do not join clauses with commas");
    expect(p).toContain("chair-table, chair, table, figure, question");
    expect(p).toContain("label at most 14 characters");
    expect(p).not.toContain("scene_type");
    expect(p).not.toContain("callout");
    expect(p).toContain("Loop:");
    expect(p).toContain("600-760");
    expect(p).toContain("science proves");
    expect(p).not.toContain("Fix these issues");
  });
  it("omits loop line when false and adds feedback", () => {
    const p = buildScriptPrompt(topic, { ...plan, loop: false }, ["[lint] length: 900 chars"]);
    expect(p).not.toContain("Loop:");
    expect(p).toContain("Fix these issues");
    expect(p).toContain("- [lint] length: 900 chars");
  });
});
