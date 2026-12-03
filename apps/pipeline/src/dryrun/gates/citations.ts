import { existsSync } from "node:fs";
import path from "node:path";
import { CitationCache } from "@pe/content/factcheck/cache";
import { verifyCitedSources } from "@pe/content/factcheck/citations";
import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";
import { REPO_ROOT, log } from "../context";

export const DEFAULT_CITATION_CACHE = "data/citation-cache.json";

/**
 * Crossref verification of every cited source (FACT-03), offline-first from the committed cache
 * overlaid by `<stateDir>/citation-cache.json`. With no cache entry and no API, it fails closed.
 * The refreshed cache is written back to the state dir only with --record (R-4).
 */
export function citationsGate(ctx: DryRunContext): ScriptGate {
  let cache: CitationCache | undefined;
  const statePath = () => path.resolve(ctx.opts.stateDir, "citation-cache.json");
  const load = (): CitationCache => {
    const base = path.resolve(REPO_ROOT, ctx.opts.citationCachePath ?? DEFAULT_CITATION_CACHE);
    const c = new CitationCache().load(base);
    const overlay = statePath();
    if (overlay !== base && existsSync(overlay)) c.load(overlay);
    return c;
  };
  return {
    name: "citations",
    exitCode: 10,
    async check({ llm }) {
      cache ??= load();
      const r = await verifyCitedSources(llm, ctx.topic, { fetch: ctx.deps.fetch, cache, date: ctx.opts.date });
      for (const w of r.warnings) log(ctx, `citations: ${w}`);
      if (r.status === "pass") ctx.gateData.verifiedSources = r.verifiedSources;
      if (ctx.opts.record) cache.save(statePath());
      return { status: r.status, issues: r.issues, data: r.verifiedSources };
    },
  };
}
