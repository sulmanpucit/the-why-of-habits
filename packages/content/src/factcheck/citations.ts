import type { ScriptLlm, Topic } from "@pe/core";
import { CitationCache, isFresh, type CacheEntry } from "./cache";
import { CitationServiceError, judgeRecord, verifyDoi, type RetryOptions, type VerifyResult } from "./crossref";
import { fetchAbstract } from "./openalex";

export interface VerifiedSource {
  index: number;
  doi: string;
  title: string;
  year: number | null;
  authors: string;
  venue: string;
  abstract: string | null;
  corrections: number;
}

export interface CitationCheckResult {
  status: "pass" | "rewrite" | "reject";
  issues: string[];
  warnings: string[];
  verifiedSources: VerifiedSource[];
}

export interface VerifyCitedOptions {
  fetch: typeof fetch;
  cache?: CitationCache;
  /** Run date (YYYY-MM-DD): cache freshness and checkedAt both use it. */
  date: string;
  retry?: RetryOptions;
}

export const UNAVAILABLE_ISSUE = "citation verification unavailable";

/** Re-applies the title/year rules to a cached record so an edited topic source is not trusted blindly. */
function fromCache(source: Topic["sources"][number], e: CacheEntry): VerifyResult {
  if (e.retracted || !e.title || e.via === "none") {
    return { ok: e.ok, ...(e.reason ? { reason: e.reason } : {}), title: e.title, year: e.year, retracted: e.retracted, corrections: e.corrections, via: e.via };
  }
  const r = judgeRecord(source, { titles: [e.title], year: e.year, retracted: false, corrections: e.corrections }, e.via);
  // A Semantic Scholar record that no longer matches counts as not found (same rule as verifyDoi).
  return e.via === "s2" && !r.ok ? { ...r, reason: "not_found" } : r;
}

async function lookupSource(
  topic: Topic,
  i: number,
  opts: VerifyCitedOptions,
  abstracts: Map<string, string | null>,
  warnings: string[],
): Promise<VerifyResult> {
  const source = topic.sources[i]!;
  const cached = opts.cache?.get(source.doi);
  if (cached && isFresh(cached, opts.date)) {
    abstracts.set(source.doi, cached.abstract);
    return fromCache(source, cached);
  }
  try {
    const r = await verifyDoi(source.doi, source, opts.fetch, opts.retry);
    let abstract: string | null = null;
    if (r.ok) abstract = await fetchAbstract(source.doi, opts.fetch, opts.retry).catch(() => null);
    abstracts.set(source.doi, abstract);
    opts.cache?.set(source.doi, {
      doi: source.doi,
      ok: r.ok,
      ...(r.reason ? { reason: r.reason } : {}),
      title: r.title,
      year: r.year,
      retracted: r.retracted,
      corrections: r.corrections,
      abstract,
      via: r.via,
      checkedAt: opts.date.slice(0, 10),
    });
    return r;
  } catch (err) {
    if (!(err instanceof CitationServiceError)) throw err;
    if (!cached) throw err;
    warnings.push(`source ${i}: citation service unavailable, using cached result from ${cached.checkedAt}`);
    abstracts.set(source.doi, cached.abstract);
    return fromCache(source, cached);
  }
}

function toVerifiedSource(topic: Topic, abstracts: Map<string, string | null>, i: number, r: VerifyResult): VerifiedSource {
  const s = topic.sources[i]!;
  return {
    index: i,
    doi: s.doi,
    title: r.title || s.title,
    year: r.year,
    authors: s.authors,
    venue: s.venue,
    abstract: abstracts.get(s.doi) ?? null,
    corrections: r.corrections,
  };
}

/**
 * Best-effort resolution of every topic source's verified record (with abstract) for the script
 * writer, through the same cache verifyCitedSources uses so the later gate makes no duplicate fetches.
 * Never throws on a citation-service outage; it returns what it has plus a warning.
 */
export async function resolveTopicSources(
  topic: Topic,
  opts: VerifyCitedOptions,
): Promise<{ verifiedSources: VerifiedSource[]; warnings: string[] }> {
  const warnings: string[] = [];
  const abstracts = new Map<string, string | null>();
  const verified: VerifiedSource[] = [];
  for (let i = 0; i < topic.sources.length; i++) {
    try {
      const r = await lookupSource(topic, i, opts, abstracts, warnings);
      if (r.ok) verified.push(toVerifiedSource(topic, abstracts, i, r));
    } catch (err) {
      if (!(err instanceof CitationServiceError)) throw err;
      warnings.push(`writer sources incomplete: ${err.message}`);
      break;
    }
  }
  verified.sort((x, y) => x.index - y.index);
  return { verifiedSources: verified, warnings };
}

/**
 * Verifies every source the script's claims cite (FACT-03), plus the topic's other sources as
 * background reading for the checker and description (FACT-06).
 * - a cited source that is retracted -> reject
 * - a cited source that cannot be checked and has no cache entry -> reject (fail closed)
 * - a cited source that is not found or mismatched -> rewrite
 */
export async function verifyCitedSources(llm: ScriptLlm, topic: Topic, opts: VerifyCitedOptions): Promise<CitationCheckResult> {
  const warnings: string[] = [];
  const abstracts = new Map<string, string | null>();
  const lookup = (i: number) => lookupSource(topic, i, opts, abstracts, warnings);
  const toVerified = (i: number, r: VerifyResult) => toVerifiedSource(topic, abstracts, i, r);

  const cited = [...new Set(llm.claims.map((c) => c.source_index))]
    .filter((i) => i >= 0 && i < topic.sources.length)
    .sort((a, b) => a - b);

  const issues: string[] = [];
  const verified: VerifiedSource[] = [];
  let reject = false;
  for (const i of cited) {
    let r: VerifyResult;
    try {
      r = await lookup(i);
    } catch (err) {
      if (!(err instanceof CitationServiceError)) throw err;
      return { status: "reject", issues: [UNAVAILABLE_ISSUE], warnings, verifiedSources: [] };
    }
    if (r.ok) {
      verified.push(toVerified(i, r));
      if (r.corrections > 0) warnings.push(`source ${i} (${topic.sources[i]!.doi}) has ${r.corrections} correction notice(s)`);
    } else if (r.reason === "retracted") {
      reject = true;
      issues.push(`source ${i} is retracted (${topic.sources[i]!.doi}); the topic cannot rely on it`);
    } else {
      issues.push(`source ${i} failed verification (${r.reason ?? "not_found"}): remove the claim or soften it without naming the study`);
    }
  }

  // Background sources: best effort; stop asking once a service is down.
  for (let i = 0; i < topic.sources.length; i++) {
    if (cited.includes(i)) continue;
    try {
      const r = await lookup(i);
      if (r.ok) verified.push(toVerified(i, r));
    } catch (err) {
      if (!(err instanceof CitationServiceError)) throw err;
      warnings.push(`background sources skipped: ${err.message}`);
      break;
    }
  }

  verified.sort((a, b) => a.index - b.index);
  const status = reject ? "reject" : issues.length ? "rewrite" : "pass";
  return { status, issues, warnings, verifiedSources: verified };
}
