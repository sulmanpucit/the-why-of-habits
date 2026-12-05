import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_PLAN, ScriptLlmSchema, TopicsFileSchema, VariationPlanSchema } from "@pe/core";
import type { ScriptLlm } from "@pe/core";
import { AnthropicLlmClient } from "@pe/content/llm";
import { formatLintGate } from "@pe/content/lint";
import { scriptLlmToScript } from "@pe/content/mapScript";
import { buildMetadata } from "@pe/content/metadata";
import { SCRIPT_EFFORT, SCRIPT_MAX_TOKENS, SCRIPT_MODEL } from "@pe/content/models";
import { SCRIPT_SYSTEM, buildScriptPrompt } from "@pe/content/prompts";
import { runScriptLoop } from "@pe/content/scriptLoop";
import { parseArgs } from "../args";

export async function run(args: string[]): Promise<void> {
  // Check the key FIRST: touch nothing when it is missing.
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("script: ANTHROPIC_API_KEY is not set");
    process.exitCode = 14;
    return;
  }
  const a = parseArgs(args);
  if (!a.topic || !a.out) throw new Error("Usage: script --topic <slug> --out <dir> [--state-dir data] [--plan file]");

  const stateDir = a["state-dir"] ?? "data";
  const topics = TopicsFileSchema.parse(JSON.parse(await readFile(path.join(stateDir, "topics.json"), "utf8")));
  const topic = topics.topics.find((t) => t.slug === a.topic);
  if (!topic) throw new Error(`Unknown topic slug: ${a.topic}`);
  const plan = a.plan
    ? VariationPlanSchema.parse(JSON.parse(await readFile(a.plan, "utf8")))
    : { ...DEFAULT_PLAN, seed: topic.slug };

  const client = new AnthropicLlmClient();
  const result = await runScriptLoop({
    generate: (feedback, _attempt, previous) =>
      client.parse<ScriptLlm>({
        purpose: "script",
        model: SCRIPT_MODEL,
        system: SCRIPT_SYSTEM,
        user: buildScriptPrompt(topic, plan, feedback, previous),
        schema: ScriptLlmSchema,
        effort: SCRIPT_EFFORT,
        maxTokens: SCRIPT_MAX_TOKENS,
      }),
    toScript: (llm) => scriptLlmToScript(llm, topic, plan),
    gates: [formatLintGate(topic)],
    log: (m) => console.log(`script: ${m}`),
  });

  const out = path.resolve(a.out);
  await mkdir(out, { recursive: true });
  if (!result.ok) {
    await writeFile(
      path.join(out, "script.failed.json"),
      JSON.stringify({ reason: result.reason, gate: result.gate, attempts: result.attempts, gateLog: result.gateLog }, null, 2),
    );
    console.error(`script: failed (${result.reason}, gate ${result.gate}, attempts ${result.attempts})`);
    process.exitCode = result.exitCode;
    return;
  }
  const metadata = buildMetadata({
    topic,
    script: result.script,
    sources: topic.sources,
    voice: { provider: result.script.tts.provider, voice: result.script.tts.voice },
  });
  await writeFile(path.join(out, "script.llm.json"), JSON.stringify(result.llm, null, 2));
  await writeFile(path.join(out, "script.json"), JSON.stringify(result.script, null, 2));
  await writeFile(path.join(out, "metadata.json"), JSON.stringify(metadata, null, 2));
  console.log(`script: ok attempts=${result.attempts} out=${out}`);
}
