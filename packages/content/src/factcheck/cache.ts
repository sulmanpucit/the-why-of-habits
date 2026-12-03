import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

export const CACHE_TTL_DAYS = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

export const CacheEntrySchema = z.object({
  doi: z.string().regex(/^10\.\d{4,9}\/\S+$/),
  ok: z.boolean(),
  reason: z.enum(["title_mismatch", "year_mismatch", "retracted", "not_found"]).optional(),
  title: z.string(),
  year: z.number().int().nullable(),
  retracted: z.boolean(),
  corrections: z.number().int().min(0),
  abstract: z.string().max(1500).nullable(),
  via: z.enum(["crossref", "s2", "none"]),
  /** ISO date (YYYY-MM-DD) supplied by the caller, so runs stay deterministic. */
  checkedAt: z.string().regex(DATE_RE),
});

export const CacheFileSchema = z.object({ version: z.literal(1), entries: z.record(z.string(), CacheEntrySchema) });

export type CacheEntry = z.infer<typeof CacheEntrySchema>;

const key = (doi: string) => doi.trim().toLowerCase();

/** True when the entry was checked fewer than 30 days before `date` (or after it, for back-dated runs). */
export function isFresh(entry: CacheEntry, date: string): boolean {
  const age = Date.parse(date.slice(0, 10)) - Date.parse(entry.checkedAt.slice(0, 10));
  return Number.isFinite(age) && age < CACHE_TTL_DAYS * 86_400_000;
}

/** DOI -> verification result cache, persisted as `{ version: 1, entries: { "<doi>": entry } }`. */
export class CitationCache {
  private entries = new Map<string, CacheEntry>();

  get size(): number {
    return this.entries.size;
  }

  /** Merges a cache file into this cache (later loads override). A missing file is a no-op. */
  load(file: string): this {
    if (!existsSync(file)) return this;
    const parsed = CacheFileSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    for (const e of Object.values(parsed.entries)) this.entries.set(key(e.doi), e);
    return this;
  }

  get(doi: string): CacheEntry | undefined {
    return this.entries.get(key(doi));
  }

  set(doi: string, entry: CacheEntry): void {
    this.entries.set(key(doi), CacheEntrySchema.parse(entry));
  }

  /** Writes entries sorted by DOI so diffs stay small. */
  save(file: string): void {
    const sorted = [...this.entries.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const out = { version: 1, entries: Object.fromEntries(sorted.map(([, e]) => [e.doi, e])) };
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  }
}
