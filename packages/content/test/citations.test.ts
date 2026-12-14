import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ScriptLlmSchema, TopicsFileSchema, type ScriptLlm, type Topic } from "@pe/core";
import { CitationServiceError, normalizeTitle, titleRatio, verifyDoi } from "../src/factcheck/crossref";
import { fetchAbstract } from "../src/factcheck/openalex";
import { CitationCache, type CacheEntry } from "../src/factcheck/cache";
import { resolveTopicSources, verifyCitedSources } from "../src/factcheck/citations";

const root = path.resolve(__dirname, "../../..");
const FX = path.join(root, "fixtures/dry-run");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const crossrefFixture = (doi: string) =>
  readJson(path.join(FX, "crossref", `${doi.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`));
const llm: ScriptLlm = ScriptLlmSchema.parse(readJson(path.join(FX, "llm-script.json")));
const topics = TopicsFileSchema.parse(readJson(path.join(root, "data/topics.json"))).topics;
const chair: Topic = topics.find((t) => t.slug === "pushing-your-chair-in")!;
const CIALDINI = chair.sources[0]!;
const KEIZER = chair.sources[1]!;
const DATE = "2026-12-03";
const noSleep = async () => {};
const fast = { sleep: noSleep };

type Route = (url: string) => Response | undefined;
interface FakeFetch {
  fn: typeof fetch;
  calls: Array<{ url: string; headers: Record<string, string> }>;
}
/** Routes by URL; unmatched URLs return 404. Crossref fixtures are served by default. */
function fakeFetch(...routes: Route[]): FakeFetch {
  const calls: FakeFetch["calls"] = [];
  const fn = (async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: Object.fromEntries(new Headers(init?.headers).entries()) });
    for (const r of routes) {
      const res = r(url);
      if (res) return res;
    }
    const i = url.indexOf("api.crossref.org/works/");
    if (i >= 0) {
      const doi = decodeURIComponent(url.slice(i + "api.crossref.org/works/".length).split("?")[0]!);
      try {
        return new Response(JSON.stringify(crossrefFixture(doi)), { status: 200 });
      } catch {
        /* fall through */
      }
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
  return { fn, calls };
}
const crossrefWith = (doi: string, patch: (m: any) => void): Route => (url) => {
  if (!url.includes("api.crossref.org/works/") || !decodeURIComponent(url).includes(doi)) return undefined;
  const body = crossrefFixture(doi);
  patch(body.message);
  return new Response(JSON.stringify(body), { status: 200 });
};
const isCrossref = (url: string) => url.includes("api.crossref.org/works/");

describe("title matching", () => {
  it("normalizes JATS tags, case and punctuation", () => {
    expect(normalizeTitle("The <i>Spreading</i> of Disorder!")).toBe("the spreading of disorder");
    expect(titleRatio("the spreading of disorder", "the spreading of disorder")).toBe(1);
    expect(titleRatio("the spreading of disorder", "a completely different paper")).toBeLessThan(0.5);
  });
});

describe("verifyDoi (FACT-03)", () => {
  it("verifies a matching Crossref record and sends the polite User-Agent", async () => {
    const f = fakeFetch();
    const r = await verifyDoi(CIALDINI.doi, CIALDINI, f.fn, fast);
    expect(r).toMatchObject({ ok: true, year: 1990, retracted: false, corrections: 0, via: "crossref" });
    expect(r.title).toContain("A focus theory of normative conduct");
    expect(f.calls[0]!.url).toContain(`api.crossref.org/works/${encodeURIComponent(CIALDINI.doi)}`);
    expect(f.calls[0]!.headers["user-agent"]).toMatch(/^the-why-of-habits\/1\.0/);
  });

  it("strips JATS tags and joins the subtitle before comparing", async () => {
    const f = fakeFetch(
      crossrefWith(KEIZER.doi, (m) => {
        m.title = ["The <i>Spreading</i>"];
        m.subtitle = ["of Disorder"];
      }),
    );
    expect((await verifyDoi(KEIZER.doi, KEIZER, f.fn, fast)).ok).toBe(true);
  });

  it("rejects a title mismatch and a year off by two", async () => {
    const f = fakeFetch();
    expect(await verifyDoi(KEIZER.doi, { ...KEIZER, title: "Why cats ignore their owners at night" }, f.fn, fast)).toMatchObject({
      ok: false,
      reason: "title_mismatch",
    });
    expect(await verifyDoi(KEIZER.doi, { ...KEIZER, year: 2010 }, f.fn, fast)).toMatchObject({ ok: false, reason: "year_mismatch" });
    expect((await verifyDoi(KEIZER.doi, { ...KEIZER, year: 2009 }, f.fn, fast)).ok).toBe(true);
  });

  it("flags retraction, withdrawal and expression of concern; counts corrections", async () => {
    for (const type of ["retraction", "withdrawal", "expression_of_concern"]) {
      const f = fakeFetch(crossrefWith(KEIZER.doi, (m) => (m["updated-by"] = [{ type, DOI: "10.1/x" }])));
      expect(await verifyDoi(KEIZER.doi, KEIZER, f.fn, fast), type).toMatchObject({ ok: false, reason: "retracted", retracted: true });
    }
    const f = fakeFetch(crossrefWith(KEIZER.doi, (m) => (m["updated-by"] = [{ type: "correction", DOI: "10.1/y" }])));
    expect(await verifyDoi(KEIZER.doi, KEIZER, f.fn, fast)).toMatchObject({ ok: true, corrections: 1 });
  });

  it("falls back to Semantic Scholar on a Crossref 404", async () => {
    const doi = "10.31234/osf.io/abcde";
    const source = { title: "A preprint about chairs", year: 2021 };
    const found = fakeFetch((url) =>
      url.includes(`api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(doi)}`)
        ? new Response(JSON.stringify({ title: "A Preprint About Chairs", year: 2021, venue: "PsyArXiv", authors: [] }), { status: 200 })
        : undefined,
    );
    expect(await verifyDoi(doi, source, found.fn, fast)).toMatchObject({ ok: true, via: "s2" });
    expect(await verifyDoi(doi, source, fakeFetch().fn, fast)).toMatchObject({ ok: false, reason: "not_found" });
  });

  it("retries a 429, honours Retry-After capped at 10 s, and never maps it to not_found", async () => {
    let n = 0;
    const delays: number[] = [];
    const f = fakeFetch((url) => {
      if (!isCrossref(url)) return undefined;
      n++;
      return n === 1 ? new Response("slow down", { status: 429, headers: { "retry-after": "60" } }) : undefined;
    });
    const r = await verifyDoi(KEIZER.doi, KEIZER, f.fn, { sleep: async (ms) => void delays.push(ms) });
    expect(r.ok).toBe(true);
    expect(delays).toEqual([10_000]);

    const always = fakeFetch((url) => (isCrossref(url) ? new Response("", { status: 429 }) : undefined));
    await expect(verifyDoi(KEIZER.doi, KEIZER, always.fn, fast)).rejects.toBeInstanceOf(CitationServiceError);
    expect(always.calls.filter((c) => isCrossref(c.url)).length).toBe(3);
  });
});

describe("fetchAbstract (OpenAlex)", () => {
  it("reconstructs an abstract from the inverted index and returns null on 404", async () => {
    const f = fakeFetch((url) =>
      url.includes("api.openalex.org/works/doi:")
        ? new Response(JSON.stringify({ abstract_inverted_index: { People: [0], litter: [1], less: [2], "<b>here.</b>": [3] } }), {
            status: 200,
          })
        : undefined,
    );
    expect(await fetchAbstract(KEIZER.doi, f.fn, fast)).toBe("People litter less here.");
    expect(await fetchAbstract(KEIZER.doi, fakeFetch().fn, fast)).toBeNull();
  });
});

describe("CitationCache", () => {
  const entry = (checkedAt: string): CacheEntry => ({
    doi: KEIZER.doi,
    ok: true,
    title: "The Spreading of Disorder",
    year: 2008,
    retracted: false,
    corrections: 0,
    abstract: null,
    via: "crossref",
    checkedAt,
  });

  it("round-trips through save/load and rejects a malformed file", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "pe-cache-"));
    const file = path.join(dir, "c.json");
    const c = new CitationCache();
    c.set(KEIZER.doi, entry(DATE));
    c.save(file);
    expect(new CitationCache().load(file).get(KEIZER.doi.toUpperCase())).toEqual(entry(DATE));
    writeFileSync(file, JSON.stringify({ version: 1, entries: { x: { doi: 1 } } }));
    expect(() => new CitationCache().load(file)).toThrow();
    expect(new CitationCache().load(path.join(dir, "missing.json")).size).toBe(0);
  });

  it("uses a fresh entry without fetching and refetches a stale one", async () => {
    const one: ScriptLlm = { ...llm, claims: [llm.claims[2]!] }; // cites source 1 (Keizer) only
    const small: Topic = { ...chair, sources: [CIALDINI, KEIZER] };
    const fresh = new CitationCache();
    fresh.set(CIALDINI.doi, { ...entry("2026-11-20"), doi: CIALDINI.doi, title: CIALDINI.title, year: 1990 });
    fresh.set(KEIZER.doi, entry("2026-11-20"));
    const f1 = fakeFetch();
    const r1 = await verifyCitedSources(one, small, { fetch: f1.fn, cache: fresh, date: DATE, retry: fast });
    expect(r1.status).toBe("pass");
    expect(f1.calls.length).toBe(0);

    const stale = new CitationCache();
    stale.set(KEIZER.doi, entry("2026-10-01"));
    const f2 = fakeFetch();
    const r2 = await verifyCitedSources(one, small, { fetch: f2.fn, cache: stale, date: DATE, retry: fast });
    expect(r2.status).toBe("pass");
    expect(f2.calls.some((c) => isCrossref(c.url) && c.url.includes(encodeURIComponent(KEIZER.doi)))).toBe(true);
    expect(stale.get(KEIZER.doi)!.checkedAt).toBe(DATE);
  });

  it("falls back to a stale entry with a warning when the API is down", async () => {
    const one: ScriptLlm = { ...llm, claims: [llm.claims[2]!] };
    const stale = new CitationCache();
    stale.set(KEIZER.doi, entry("2026-10-01"));
    const down = fakeFetch(() => new Response("", { status: 503 }));
    const r = await verifyCitedSources(one, { ...chair, sources: [CIALDINI, KEIZER] }, { fetch: down.fn, cache: stale, date: DATE, retry: fast });
    expect(r.status).toBe("pass");
    expect(r.warnings.some((w) => w.includes("source 1") && w.includes("2026-10-01"))).toBe(true);
  });
});

describe("verifyCitedSources", () => {
  it("passes the canned script and returns cited plus background sources", async () => {
    const r = await verifyCitedSources(llm, chair, { fetch: fakeFetch().fn, cache: new CitationCache(), date: DATE, retry: fast });
    expect(r.status).toBe("pass");
    expect(r.issues).toEqual([]);
    expect(r.verifiedSources.map((s) => s.index)).toEqual([0, 1, 2, 3]);
    expect(r.verifiedSources[0]).toMatchObject({ index: 0, doi: CIALDINI.doi, year: 1990, authors: CIALDINI.authors, venue: CIALDINI.venue, abstract: null, corrections: 0 });
  });

  it("rejects a retracted cited source", async () => {
    const f = fakeFetch(crossrefWith(KEIZER.doi, (m) => (m["updated-by"] = [{ type: "retraction" }])));
    const r = await verifyCitedSources(llm, chair, { fetch: f.fn, date: DATE, retry: fast });
    expect(r.status).toBe("reject");
    expect(r.issues.some((i) => i.includes("source 1") && i.includes("retracted"))).toBe(true);
  });

  it("asks for a rewrite when a cited source cannot be verified", async () => {
    const bad: Topic = { ...chair, sources: [{ ...CIALDINI, title: "Why cats ignore their owners at night" }, ...chair.sources.slice(1)] };
    const r = await verifyCitedSources(llm, bad, { fetch: fakeFetch().fn, date: DATE, retry: fast });
    expect(r.status).toBe("rewrite");
    expect(r.issues).toEqual([
      "source 0 failed verification (title_mismatch): remove the claim or soften it without naming the study",
    ]);
  });

  it("fails closed when the API is throttled and nothing is cached", async () => {
    const f = fakeFetch((url) => (isCrossref(url) ? new Response("", { status: 429 }) : undefined));
    const r = await verifyCitedSources(llm, chair, { fetch: f.fn, cache: new CitationCache(), date: DATE, retry: fast });
    expect(r.status).toBe("reject");
    expect(r.issues).toEqual(["citation verification unavailable"]);
  });
});

describe("resolveTopicSources", () => {
  const entry = (s: Topic["sources"][number], abstract: string | null): CacheEntry => ({
    doi: s.doi,
    ok: true,
    title: s.title,
    year: s.year,
    retracted: false,
    corrections: 0,
    abstract,
    via: "crossref",
    checkedAt: DATE,
  });

  it("makes no fetch with a fresh cache and returns cached abstracts sorted by index", async () => {
    const cache = new CitationCache();
    chair.sources.forEach((s, i) => cache.set(s.doi, entry(s, `Abstract number ${i}`)));
    const f = fakeFetch();
    const r = await resolveTopicSources(chair, { fetch: f.fn, cache, date: DATE, retry: fast });
    expect(f.calls).toEqual([]);
    expect(r.verifiedSources.map((s) => s.index)).toEqual(chair.sources.map((_, i) => i));
    expect(r.verifiedSources[1]!.abstract).toBe("Abstract number 1");
  });

  it("fills the cache so a following verifyCitedSources makes no second fetch", async () => {
    const cache = new CitationCache();
    const f = fakeFetch();
    const r = await resolveTopicSources(chair, { fetch: f.fn, cache, date: DATE, retry: fast });
    expect(r.verifiedSources.length).toBe(chair.sources.length);
    const before = f.calls.length;
    expect(before).toBeGreaterThan(0);
    await verifyCitedSources(llm, chair, { fetch: f.fn, cache, date: DATE, retry: fast });
    expect(f.calls.length).toBe(before);
  });

  it("does not throw when the service is down; returns a warning", async () => {
    const f = fakeFetch((url) => (isCrossref(url) ? new Response("", { status: 429 }) : undefined));
    const r = await resolveTopicSources(chair, { fetch: f.fn, cache: new CitationCache(), date: DATE, retry: fast });
    expect(r.verifiedSources).toEqual([]);
    expect(r.warnings.some((w) => w.startsWith("writer sources incomplete:"))).toBe(true);
  });
});
