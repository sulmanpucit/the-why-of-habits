import type { BeatSpec, Script } from "@pe/core";
import { hookMatchesPattern } from "@pe/content/hookCheck";
import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";

/** A visual with its position: beat (scene) index and unit index within the beat. */
export interface PlacedVisual {
  beat: number;
  unit: number;
  spec: BeatSpec;
}

export function placedVisuals(script: Script): PlacedVisual[] {
  return script.scenes.flatMap((sc, beat) => (sc.visuals ?? []).map((spec, unit) => ({ beat, unit, spec })));
}

/** The script's visual types in order, flattened over scenes (history `beatTypes`). */
export function scriptBeatTypes(script: Script | undefined): string[] {
  return script ? placedVisuals(script).map((v) => v.spec.type) : [];
}

/** The object a visual shows (subject, or `from` for transform), if it has one. */
function subjectOf(spec: BeatSpec): string | null {
  const p = spec.params as Record<string, unknown>;
  const s = p.subject ?? p.from;
  return typeof s === "string" ? s : null;
}

export const VARIETY = { minDistinct: 6, maxPerType: 3 } as const;

const TERMINAL = /[.?!]["')\]]*$/;
const at = (v: PlacedVisual) => `beat ${v.beat} unit ${v.unit}`;

/** Every rule the plan and D-03 put on the script's visuals and closing line. */
export function variationIssues(ctx: Pick<DryRunContext, "plan">, script: Script): string[] {
  const { plan } = ctx;
  const issues: string[] = [];
  const scenes = script.scenes;
  const vis = placedVisuals(script);
  const shortlist = plan.beatShortlist.join(", ");

  if (scenes.length !== plan.pacing.beats) {
    issues.push(`variation: pacing has ${scenes.length} beats; write exactly ${plan.pacing.beats} beats`);
  }

  for (const v of vis) {
    if (!(plan.beatShortlist as readonly string[]).includes(v.spec.type)) {
      issues.push(`variation: ${at(v)} uses ${v.spec.type}, which is not in this video's beat types; use one of ${shortlist}`);
    }
  }

  const first = vis[0];
  if (first && first.spec.type !== plan.hookBeat) {
    issues.push(`variation: beat 0 unit 0 is ${first.spec.type}; the first visual must be ${plan.hookBeat}`);
  }

  // In-video variety (D-03).
  const counts = new Map<string, number>();
  for (const v of vis) counts.set(v.spec.type, (counts.get(v.spec.type) ?? 0) + 1);
  const need = Math.min(VARIETY.minDistinct, vis.length);
  if (counts.size < need) {
    const unused = plan.beatShortlist.filter((t) => !counts.has(t));
    issues.push(`variation: only ${counts.size} distinct beat types; use at least ${need}, for example ${unused.join(", ")}`);
  }
  for (const [type, n] of counts) {
    if (n > VARIETY.maxPerType) {
      const where = vis.filter((v) => v.spec.type === type).map(at).join(", ");
      const unused = plan.beatShortlist.filter((t) => !counts.has(t));
      issues.push(
        `variation: ${type} is used ${n} times (max ${VARIETY.maxPerType}) at ${where}; swap some for ${unused.length ? unused.join(", ") : shortlist}`,
      );
    }
  }
  for (let i = 1; i < vis.length; i++) {
    if (vis[i]!.spec.type === vis[i - 1]!.spec.type) {
      issues.push(`variation: ${at(vis[i - 1]!)} and ${at(vis[i]!)} are both ${vis[i]!.spec.type}; never use the same type twice in a row`);
    }
  }

  // Loopable ending (VAR-05).
  const lastNarration = scenes[scenes.length - 1]?.narration.trim() ?? "";
  const last = vis[vis.length - 1];
  if (plan.loop) {
    if (TERMINAL.test(lastNarration)) {
      issues.push("variation: loop ending: the last sentence must stay open (no . ? or ! at the end) so it flows back into the hook");
    }
    if (first && last && last !== first) {
      const fs = subjectOf(first.spec);
      const ls = subjectOf(last.spec);
      if (last.spec.type !== first.spec.type || fs !== ls) {
        issues.push(
          `variation: loop ending: the last visual (${at(last)}, ${last.spec.type}${ls ? ` ${ls}` : ""}) must repeat the first visual's type and subject (${first.spec.type}${fs ? ` ${fs}` : ""})`,
        );
      }
    }
  } else if (lastNarration && !TERMINAL.test(lastNarration)) {
    issues.push("variation: the last sentence must end with . ? or ! (this video does not loop)");
  }

  // Hook pattern (VAR-03).
  const hook = hookMatchesPattern(scenes[0]?.narration ?? "", plan.hookPattern);
  if (!hook.ok) issues.push(`variation: beat 0 ${hook.reason}`);

  return issues;
}

/** Visible variation against the plan (VAR-01..03, VAR-05, D-03). Rewrite on any issue, exit 11. */
export function variationGate(ctx: DryRunContext): ScriptGate {
  return {
    name: "variation",
    exitCode: 11,
    async check({ script }) {
      const issues = variationIssues(ctx, script);
      const data = { types: scriptBeatTypes(script), issues };
      ctx.gateData.variation = data;
      return { status: issues.length ? "rewrite" : "pass", issues, data };
    },
  };
}
