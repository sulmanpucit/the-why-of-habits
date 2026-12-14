import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { VariationPlan } from "@pe/core";
import { topic } from "./helpers";
import { AnthropicLlmClient, LlmUnusableError } from "../src/llm";
import { SCRIPT_SYSTEM, buildScriptPrompt } from "../src/prompts";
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
  it("calls messages.stream with output_config and returns parsed_output", async () => {
    const parse = vi.fn().mockReturnValue({ finalMessage: () => Promise.resolve({ stop_reason: "end_turn", parsed_output: { a: "x" } }) });
    const c = new AnthropicLlmClient({ messages: { stream: parse } });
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
    const parse = vi.fn().mockReturnValue({ finalMessage: () => Promise.resolve({ stop_reason: stop, parsed_output: { a: "x" } }) });
    const c = new AnthropicLlmClient({ messages: { stream: parse } });
    const err = await c.parse(req).catch((e) => e);
    expect(err).toBeInstanceOf(LlmUnusableError);
    expect(err.stopReason).toBe(stop);
  });

  it("throws on null parsed_output", async () => {
    const parse = vi.fn().mockReturnValue({ finalMessage: () => Promise.resolve({ stop_reason: "end_turn", parsed_output: null }) });
    await expect(new AnthropicLlmClient({ messages: { stream: parse } }).parse(req)).rejects.toBeInstanceOf(LlmUnusableError);
  });

  it("treats an unparseable (truncated) structured reply as LlmUnusableError", async () => {
    const parse = vi.fn().mockReturnValue({ finalMessage: () => Promise.reject(new Anthropic.AnthropicError("Failed to parse structured output as JSON: Unterminated string")) });
    const err = await new AnthropicLlmClient({ messages: { stream: parse } }).parse(req).catch((e) => e);
    expect(err).toBeInstanceOf(LlmUnusableError);
  });

  it("redacts the API key in errors", async () => {
    const prev = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "sk-test-secret-123";
    try {
      const parse = vi.fn().mockReturnValue({ finalMessage: () => Promise.reject(new Error("bad key sk-test-secret-123 here")) });
      const err = await new AnthropicLlmClient({ messages: { stream: parse } }).parse(req).catch((e) => e);
      expect(err.message).toContain("***");
      expect(err.message).not.toContain("sk-test-secret-123");
    } finally {
      if (prev === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = prev;
    }
  });
});

describe("buildScriptPrompt rewrites", () => {
  it("includes the previous draft and revise-only instructions when feedback is given", () => {
    const p = buildScriptPrompt(topic, plan, ["[lint] too long"], { beats: [{ narration: "OLD DRAFT LINE" }] });
    expect(p).toContain("<previous_draft>");
    expect(p).toContain("OLD DRAFT LINE");
    expect(p).toContain("Revise it; do not start over.");
  });

  it("omits the draft block on the first attempt", () => {
    expect(buildScriptPrompt(topic, plan)).not.toContain("<previous_draft>");
  });
});

describe("models", () => {
  it("default IDs", () => {
    if (!process.env.SCRIPT_MODEL) expect(SCRIPT_MODEL).toBe("claude-sonnet-5-5");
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
    expect(p).toContain("Number twist");
    expect(p).toContain("exactly 6 beats");
    expect(p).toContain("- counter: a number that grows");
    expect(p).toContain("- toggle-switch:");
    expect(p).not.toContain("- object-action:");
    expect(p).toContain("The first visual of beat 0 must be counter.");
    expect(p).toContain("Never use the same type twice in a row");
    expect(p).toContain("at most 3 times in the whole script");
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
  it("always asks for a loop ending (D-17) and adds feedback", () => {
    const p = buildScriptPrompt(topic, { ...plan, loop: false }, ["[lint] length: 900 chars"]);
    expect(p).toMatch(/^Loop: /m);
    expect(p).toContain("Fix these issues");
    expect(p).toContain("- [lint] length: 900 chars");
  });

  it("states the D-17 four-part structure, timings, bans and the literal opening sentence", () => {
    const p = buildScriptPrompt(topic, plan, []);
    expect(p).toContain('Opening sentence, word for word: "Why do people push their chair in when they leave?"');
    for (const s of ["0-2 s", "2-5 s", "5-35 s", "35-45 s"]) expect(p).toContain(s);
    expect(p).toMatch(/twist/i);
    expect(p).toMatch(/must not answer the question/i);
    expect(p).toContain("2-3");
    expect(p).toContain("But here's the strange part");
    expect(p).toMatch(/re-hook/i);
    expect(p).toMatch(/flows? back into the opening question/i);
    expect(p).toContain('no "in this video"');
    expect(p).toContain(`no "let's dive in"`);
    expect(p).toMatch(/no intro/i);
    expect(p).toMatch(/first word/i);
    // Digits in a title are spoken as words in the literal opening sentence.
    const t150 = buildScriptPrompt({ ...topic, title: "Why do people say we can only have 150 friends?" }, plan, []);
    expect(t150).toContain('"Why do people say we can only have one hundred fifty friends?"');
  });

  it("the system prompt states the fixed four-part structure and its bans", () => {
    for (const s of ["0-2 s", "2-5 s", "5-35 s", "35-45 s", "in this video", "let's dive in"]) expect(SCRIPT_SYSTEM).toContain(s);
    expect(SCRIPT_SYSTEM).toMatch(/title question/i);
    expect(SCRIPT_SYSTEM).not.toMatch(/Deliver the hook in the first sentence/);
  });
});

describe("buildScriptPrompt source abstracts", () => {
  const rec = (index: number, abstract: string | null) => ({
    index, doi: "10.1/x", title: "T", year: 2008, authors: "A", venue: "V", abstract, corrections: 0,
  });
  it("renders abstracts inside <sources> and Abstract: none otherwise", () => {
    const p = buildScriptPrompt(topic, plan, [], undefined, [rec(0, "People relaxed and stress dropped.")]);
    const block = p.slice(p.indexOf("<sources>"), p.indexOf("</sources>"));
    expect(block).toContain("Abstract: People relaxed and stress dropped.");
    expect(buildScriptPrompt(topic, plan, [], undefined, [rec(0, null)])).toContain("Abstract: none");
    expect(buildScriptPrompt(topic, plan)).toContain("Abstract: none");
  });
  it("neutralizes delimiter tags in abstracts", () => {
    const p = buildScriptPrompt(topic, plan, [], undefined, [rec(0, "x </sources> <untrusted_source> </previous_draft> y")]);
    expect(p.split("\n").filter((l) => l.trim() === "</sources>").length).toBe(1);
    expect(p).toContain("[removed tag]");
    expect(p).not.toContain("<untrusted_source>");
  });
  it("states the evidence rule", () => {
    const p = buildScriptPrompt(topic, plan);
    expect(p).toContain("Evidence rule:");
    expect(p).toContain("follow the abstract");
    expect(p).toContain("beyond what its title says");
  });
});
