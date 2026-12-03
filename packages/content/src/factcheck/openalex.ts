import { getJson, type RetryOptions } from "./crossref";

export const ABSTRACT_MAX_CHARS = 1500;

/** Plain text from an OpenAlex `abstract_inverted_index` (word -> positions). */
export function reconstructAbstract(index: Record<string, number[]>): string {
  const words: string[] = [];
  for (const [w, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;
    for (const p of positions) if (Number.isInteger(p) && p >= 0 && p < 100_000) words[p] = w;
  }
  return words
    .filter((w) => w !== undefined)
    .join(" ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Abstract for a DOI from OpenAlex, as untrusted plain data (T-02-09-1): tags stripped and capped
 * at 1500 characters. Null when OpenAlex has no record or no abstract.
 */
export async function fetchAbstract(doi: string, fetchFn: typeof fetch, opts: RetryOptions = {}): Promise<string | null> {
  const mailto = process.env.CROSSREF_MAILTO?.trim();
  const q = `?select=id,abstract_inverted_index${mailto ? `&mailto=${encodeURIComponent(mailto)}` : ""}`;
  const res = await getJson(`https://api.openalex.org/works/doi:${encodeURIComponent(doi)}${q}`, fetchFn, opts);
  const idx = res.status === 200 ? res.body?.abstract_inverted_index : null;
  if (!idx || typeof idx !== "object") return null;
  const text = reconstructAbstract(idx);
  return text ? text.slice(0, ABSTRACT_MAX_CHARS) : null;
}
