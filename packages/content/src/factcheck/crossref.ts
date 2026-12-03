import pRetry from "p-retry";
import { s2Lookup } from "./semanticScholar";

/** Thrown when a citation service cannot answer (throttled, 5xx, network). Never means "not found". */
export class CitationServiceError extends Error {
  override name = "CitationServiceError";
}

export interface RetryOptions {
  /** Retries after the first attempt (default 2). */
  retries?: number;
  /** Backoff base when no Retry-After is sent (default 500 ms, doubled per attempt). */
  minDelayMs?: number;
  /** Cap for Retry-After (default 10 s). */
  maxRetryAfterMs?: number;
  /** Injected for tests. */
  sleep?: (ms: number) => Promise<void>;
}

export const MAX_RETRY_AFTER_MS = 10_000;

/** Crossref etiquette: identify the client; add a mailto when configured (never secret). */
export function userAgent(): string {
  const mailto = process.env.CROSSREF_MAILTO?.trim();
  return mailto ? `the-why-of-habits/1.0 (mailto:${mailto})` : "the-why-of-habits/1.0";
}

class Retryable extends Error {
  constructor(
    readonly status: number,
    readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status || "network error"}`);
  }
}

function parseRetryAfter(v: string | null): number | undefined {
  if (!v) return undefined;
  const s = Number(v);
  if (Number.isFinite(s)) return Math.max(0, s * 1000);
  const t = Date.parse(v);
  return Number.isNaN(t) ? undefined : Math.max(0, t - Date.now());
}

export type JsonResult = { status: 200; body: any } | { status: number; body?: undefined };

/**
 * GET JSON through the injected fetch. 429 (a throttle, honouring Retry-After capped at 10 s),
 * 5xx and network errors are retried with p-retry; after the last retry they throw
 * CitationServiceError. Other 4xx come back as `{ status }` for the caller to interpret.
 */
export async function getJson(
  url: string,
  fetchFn: typeof fetch,
  opts: RetryOptions = {},
  headers: Record<string, string> = {},
): Promise<JsonResult> {
  const retries = opts.retries ?? 2;
  const minDelay = opts.minDelayMs ?? 500;
  const cap = opts.maxRetryAfterMs ?? MAX_RETRY_AFTER_MS;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  try {
    return await pRetry(
      async () => {
        let res: Response;
        try {
          res = await fetchFn(url, { headers: { "User-Agent": userAgent(), Accept: "application/json", ...headers } });
        } catch {
          throw new Retryable(0);
        }
        if (res.status === 429 || res.status >= 500) {
          throw new Retryable(res.status, parseRetryAfter(res.headers.get("retry-after")));
        }
        if (res.status !== 200) return { status: res.status };
        try {
          return { status: 200 as const, body: await res.json() };
        } catch {
          throw new Retryable(res.status);
        }
      },
      {
        retries,
        minTimeout: 0,
        maxTimeout: 0,
        factor: 1,
        randomize: false,
        shouldRetry: () => true,
        onFailedAttempt: async ({ error, attemptNumber, retriesLeft }) => {
          if (retriesLeft <= 0) return;
          const ra = error instanceof Retryable ? error.retryAfterMs : undefined;
          await sleep(ra !== undefined ? Math.min(ra, cap) : minDelay * 2 ** (attemptNumber - 1));
        },
      },
    );
  } catch (err) {
    const what = err instanceof Error ? err.message : String(err);
    throw new CitationServiceError(`${new URL(url).host} unavailable after ${retries + 1} attempts (${what})`);
  }
}

/** Lowercase, JATS/HTML tags and diacritics removed, punctuation to spaces, whitespace collapsed. */
export function normalizeTitle(t: string): string {
  return t
    .replace(/<[^>]+>/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Normalized Levenshtein similarity in [0, 1]. */
export function titleRatio(a: string, b: string): number {
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  if (max === 0) return 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return 1 - prev[b.length]! / max;
}

export const TITLE_RATIO_MIN = 0.85;
export const YEAR_TOLERANCE = 1;

export type VerifyReason = "title_mismatch" | "year_mismatch" | "retracted" | "not_found";

export interface VerifyResult {
  ok: boolean;
  reason?: VerifyReason;
  /** Best-matching record title (title alone or title + subtitle), tags stripped. */
  title: string;
  year: number | null;
  retracted: boolean;
  corrections: number;
  via: "crossref" | "s2" | "none";
}

export interface RecordFacts {
  titles: string[];
  year: number | null;
  retracted: boolean;
  corrections: number;
}

const stripTags = (t: string) => t.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Pure comparison of a bibliographic record against the topic's source. */
export function judgeRecord(
  source: { title: string; year: number },
  rec: RecordFacts,
  via: VerifyResult["via"],
): VerifyResult {
  const want = normalizeTitle(source.title);
  let best = { title: rec.titles[0] ?? "", ratio: -1 };
  for (const t of rec.titles) {
    const r = titleRatio(normalizeTitle(t), want);
    if (r > best.ratio) best = { title: t, ratio: r };
  }
  const base = { title: stripTags(best.title), year: rec.year, retracted: rec.retracted, corrections: rec.corrections, via };
  if (rec.retracted) return { ...base, ok: false, reason: "retracted" };
  if (best.ratio < TITLE_RATIO_MIN) return { ...base, ok: false, reason: "title_mismatch" };
  if (rec.year === null || Math.abs(rec.year - source.year) > YEAR_TOLERANCE) return { ...base, ok: false, reason: "year_mismatch" };
  return { ...base, ok: true };
}

const RETRACTION_TYPES = new Set(["retraction", "partial_retraction", "withdrawal", "removal", "expression_of_concern"]);
const CORRECTION_TYPES = new Set(["correction", "erratum", "corrigendum", "addendum"]);
const updateType = (t: unknown) => String(t ?? "").toLowerCase().replace(/[\s-]+/g, "_");

function crossrefYear(m: any): number | null {
  for (const k of ["issued", "published-print", "published-online", "published", "created"]) {
    const y = m?.[k]?.["date-parts"]?.[0]?.[0];
    if (Number.isInteger(y)) return y as number;
  }
  return null;
}

/** Facts from a Crossref `message`: title variants (title, title + subtitle), year, update notices. */
export function crossrefFacts(m: any): RecordFacts {
  const title = String(m?.title?.[0] ?? "");
  const sub = String(m?.subtitle?.[0] ?? "");
  const titles = sub ? [`${title} ${sub}`, `${title}: ${sub}`, title] : [title];
  const updates: unknown[] = Array.isArray(m?.["updated-by"]) ? m["updated-by"] : [];
  const types = updates.map((u: any) => updateType(u?.type));
  return {
    titles,
    year: crossrefYear(m),
    retracted: types.some((t) => RETRACTION_TYPES.has(t)),
    corrections: types.filter((t) => CORRECTION_TYPES.has(t)).length,
  };
}

/**
 * Verifies that `doi` exists and matches the source (title ratio >= 0.85, year +-1, no retraction).
 * Crossref first; on a Crossref 404 (e.g. DataCite DOIs) Semantic Scholar is tried, and anything
 * but a matching S2 record is "not_found". Throws CitationServiceError when a service cannot answer.
 */
export async function verifyDoi(
  doi: string,
  source: { title: string; year: number },
  fetchFn: typeof fetch,
  opts: RetryOptions = {},
): Promise<VerifyResult> {
  const mailto = process.env.CROSSREF_MAILTO?.trim();
  const q = mailto ? `?mailto=${encodeURIComponent(mailto)}` : "";
  const res = await getJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}${q}`, fetchFn, opts);
  if (res.status === 200) return judgeRecord(source, crossrefFacts(res.body?.message), "crossref");

  const s2 = await s2Lookup(doi, fetchFn, opts);
  const notFound: VerifyResult = { ok: false, reason: "not_found", title: "", year: null, retracted: false, corrections: 0, via: "none" };
  if (!s2) return notFound;
  const r = judgeRecord(source, { titles: [s2.title], year: s2.year, retracted: false, corrections: 0 }, "s2");
  return r.ok ? r : notFound;
}
