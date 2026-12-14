import { existsSync } from "node:fs";
import path from "node:path";
import { CitationCache } from "@pe/content/factcheck/cache";
import { verifyCitedSources } from "@pe/content/factcheck/citations";
import type { ScriptGate } from "@pe/content/scriptLoop";
import type { DryRunContext } from "../context";
import { REPO_ROOT, log } from "../context";

export const DEFAULT_CITATION_CACHE = "data/citation-cache.json";

const caches = new WeakMap<DryRunContext, CitationCache>();

const statePathFor = (ctx: DryRunContext) => path.resolve(ctx.opts.stateDir, "citation-cache.json");

/**
 * The one CitationCache per run (committed cache overlaid by the state-dir cache), shared by the
 * writer's pre-loop source resolution and the citations gate so no DOI is fetched twice.
 */
export function citationCacheFor(ctx: DryRunContext): CitationCache {
  let c = caches.get(ctx);
  if (!c) {
    const base = path.resolve(REPO_ROOT, ctx.opts.citationCachePath ?? DEFAULT_CITATION_CACHE);
    c = new CitationCache().load(base);
    const overlay = statePathFor(ctx);
    if (overlay !== base && existsSync(overlay)) c.load(overlay);
    caches.set(ctx, c);
  }
  return c;
}

/**
 * Crossref verification of every cited source (FACT-03), offline-first from the committed cache
 * overlaid by `<stateDir>/citation-cache.json`. With no cache entry and no API, it fails closed.
 * The refreshed cache is written back to the state dir only with --record (R-4).
 */
export function citationsGate(ctx: DryRunContext): ScriptGate {
  return {
    name: "citations",
    exitCode: 10,
    async check({ llm }) {
      const cache = citationCacheFor(ctx);
      const r = await verifyCitedSources(llm, ctx.topic, { fetch: ctx.deps.fetch, cache, date: ctx.opts.date });
      for (const w of r.warnings) log(ctx, `citations: ${w}`);
      if (r.status === "pass") ctx.gateData.verifiedSources = r.verifiedSources;
      if (ctx.opts.record) cache.save(statePathFor(ctx));
      return { status: r.status, issues: r.issues, data: r.verifiedSources };
    },
  };
}
