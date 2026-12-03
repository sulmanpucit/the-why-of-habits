import { getJson, type RetryOptions } from "./crossref";

export interface S2Paper {
  title: string;
  year: number | null;
  venue: string;
  authors: string[];
}

/**
 * Semantic Scholar lookup by DOI, used only as a fallback when Crossref 404s (DataCite DOIs).
 * Returns null when S2 does not know the DOI. An optional S2_API_KEY is sent as a header and never logged.
 */
export async function s2Lookup(doi: string, fetchFn: typeof fetch, opts: RetryOptions = {}): Promise<S2Paper | null> {
  const key = process.env.S2_API_KEY?.trim();
  const url = `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(doi)}?fields=title,year,venue,authors`;
  const res = await getJson(url, fetchFn, opts, key ? { "x-api-key": key } : {});
  if (res.status !== 200 || typeof res.body?.title !== "string") return null;
  const b = res.body;
  return {
    title: b.title,
    year: Number.isInteger(b.year) ? b.year : null,
    venue: typeof b.venue === "string" ? b.venue : "",
    authors: Array.isArray(b.authors) ? b.authors.map((a: any) => String(a?.name ?? "")).filter(Boolean) : [],
  };
}
