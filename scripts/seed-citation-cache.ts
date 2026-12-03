// One-off live seeding of data/citation-cache.json for every backlog DOI (plan 02-09, FACT-03).
// Run: pnpm exec tsx scripts/seed-citation-cache.ts [--date YYYY-MM-DD]
// Uses Crossref (Semantic Scholar on 404) and OpenAlex abstracts, 200 ms apart. Never edits topics.
// Resumable: entries already checked on --date are skipped.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TopicsFileSchema } from "../packages/core/src/contracts";
import { CitationCache } from "../packages/content/src/factcheck/cache";
import { CitationServiceError, verifyDoi } from "../packages/content/src/factcheck/crossref";
import { fetchAbstract } from "../packages/content/src/factcheck/openalex";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TOPICS = path.join(ROOT, "data/topics.json");
const OUT = path.join(ROOT, "data/citation-cache.json");

const argDate = process.argv.indexOf("--date");
const date = argDate > 0 ? process.argv[argDate + 1]! : new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`invalid --date ${date}`);

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const topics = TopicsFileSchema.parse(JSON.parse(readFileSync(TOPICS, "utf8"))).topics;
type Source = (typeof topics)[number]["sources"][number];

// First occurrence of each DOI (case-insensitive) with the topic that cites it.
const unique = new Map<string, { source: Source; slug: string }>();
for (const t of topics) {
  for (const s of t.sources) if (!unique.has(s.doi.toLowerCase())) unique.set(s.doi.toLowerCase(), { source: s, slug: t.slug });
}

const cache = new CitationCache().load(OUT);
const counts = { ok: 0, title_mismatch: 0, year_mismatch: 0, not_found: 0, retracted: 0, unavailable: 0, withCorrections: 0, withAbstract: 0 };
const notes: string[] = [];

let n = 0;
for (const { source: s, slug } of unique.values()) {
  if (cache.get(s.doi)?.checkedAt === date) continue;
  n++;
  try {
    const r = await verifyDoi(s.doi, s, fetch);
    await pause(200);
    const abstract = r.ok ? await fetchAbstract(s.doi, fetch).catch(() => null) : null;
    await pause(200);
    cache.set(s.doi, {
      doi: s.doi,
      ok: r.ok,
      ...(r.reason ? { reason: r.reason } : {}),
      title: r.title,
      year: r.year,
      retracted: r.retracted,
      corrections: r.corrections,
      abstract,
      via: r.via,
      checkedAt: date,
    });
    if (r.ok) counts.ok++;
    else counts[r.reason ?? "not_found"]++;
    if (abstract) counts.withAbstract++;
    if (r.corrections) {
      counts.withCorrections++;
      notes.push(`correction notice(s): ${s.doi} x${r.corrections} (${slug})`);
    }
    if (!r.ok) notes.push(`${r.reason}: ${s.doi} (${slug})`);
    console.log(`${n} ${r.ok ? "ok" : r.reason} ${r.via} ${s.doi}${abstract ? " +abstract" : ""}`);
  } catch (err) {
    if (!(err instanceof CitationServiceError)) throw err;
    counts.unavailable++;
    notes.push(`unavailable: ${s.doi} (${err.message})`);
  }
}

cache.save(OUT);
console.log(JSON.stringify({ date, dois: unique.size, checked: n, ...counts }, null, 2));
for (const line of notes) console.log(line);
