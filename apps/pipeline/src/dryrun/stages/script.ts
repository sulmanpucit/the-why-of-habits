import { readFile } from "node:fs/promises";
import path from "node:path";
import { ScriptLlmSchema } from "@pe/core";
import type { ScriptLlm } from "@pe/core";
import { resolveTopicSources } from "@pe/content/factcheck/citations";
import { scriptLlmToScript } from "@pe/content/mapScript";
import { SCRIPT_EFFORT, SCRIPT_MAX_TOKENS, SCRIPT_MODEL } from "@pe/content/models";
import { SCRIPT_SYSTEM, buildScriptPrompt } from "@pe/content/prompts";
import { runScriptLoop } from "@pe/content/scriptLoop";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import { log } from "../context";
import { citationCacheFor } from "../gates/citations";
import { buildGates } from "../gates/index";

const RUN_ID_RE = /^[a-z0-9-]+$/;

/** Reads `<outRoot>/<reuse>/script.llm.json` (Pitfall 9: re-render without paying for a new script). */
async function loadReused(ctx: DryRunContext, reuse: string): Promise<ScriptLlm> {
  if (!RUN_ID_RE.test(reuse)) throw new Error(`invalid --reuse run id: ${reuse}`);
  const file = path.join(path.resolve(ctx.opts.outRoot), reuse, "script.llm.json");
  return ScriptLlmSchema.parse(JSON.parse(await readFile(file, "utf8"))) as ScriptLlm;
}

/** Script generation + gate loop. Gates run before any TTS or render spend (T-02-06-5). */
export async function scriptStage(ctx: DryRunContext): Promise<void> {
  const { topic, plan, opts, deps } = ctx;
  // The writer sees the same verified records (with abstracts) the checker judges against. Resolved
  // once through the gate's cache so the citations gate makes no duplicate fetches.
  const resolved = await resolveTopicSources(topic, { fetch: deps.fetch, cache: citationCacheFor(ctx), date: opts.date });
  for (const w of resolved.warnings) log(ctx, `citations (writer): ${w}`);
  const writerSources = resolved.verifiedSources;
  const generate = async (feedback: string[], attempt: number, previous?: ScriptLlm): Promise<ScriptLlm> => {
    if (attempt === 1 && opts.reuse) {
      log(ctx, `reusing script.llm.json from ${opts.reuse}`);
      return loadReused(ctx, opts.reuse);
    }
    return deps.llm.parse<ScriptLlm>({
      purpose: "script",
      model: SCRIPT_MODEL,
      system: SCRIPT_SYSTEM,
      user: buildScriptPrompt(topic, plan, feedback, previous, writerSources),
      schema: ScriptLlmSchema as never,
      effort: SCRIPT_EFFORT,
      maxTokens: SCRIPT_MAX_TOKENS,
    });
  };

  const result = await runScriptLoop({
    generate,
    toScript: (l) => scriptLlmToScript(l, topic, plan),
    gates: buildGates(ctx),
    log: (m) => log(ctx, m),
  });

  ctx.attempts = result.attempts;
  ctx.gateLog = result.gateLog;
  const llm = result.ok ? result.llm : result.lastLlm;
  if (llm) {
    ctx.llm = llm;
    await writeArtifact(ctx, "script.llm.json", llm);
  }
  if (result.ok) {
    ctx.script = result.script;
    // Gates may write ctx.gateData directly; otherwise take their GateResult.data by gate name.
    const gd = ctx.gateData;
    gd.verifiedSources ??= result.gateData.citations;
    gd.checker ??= result.gateData.checker;
    gd.similarity ??= result.gateData.similarity;
    gd.variation ??= result.gateData.variation;
    gd.lint ??= result.gateData.lint;
    await writeArtifact(ctx, "script.json", result.script);
  } else {
    const last = [...result.gateLog].reverse().find((g) => g.gate === result.gate);
    ctx.exitCode = result.exitCode;
    ctx.failure = { reason: result.reason, gate: result.gate, issue: last?.issues[0] ?? "no detail" };
    log(ctx, `script failed: ${result.reason} at ${result.gate} after ${result.attempts} attempt(s)`);
  }
  await writeArtifact(ctx, "factcheck.json", {
    attempts: ctx.attempts,
    gateLog: ctx.gateLog,
    lint: ctx.gateData.lint ?? null,
    checker: ctx.gateData.checker ?? null,
    verifiedSources: ctx.gateData.verifiedSources ?? null,
  });
}
