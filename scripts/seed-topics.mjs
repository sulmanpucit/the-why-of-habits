// Seeds data/topics.json + data/history.json from the owner-approved backlog draft (D-11b).
// Run: pnpm exec tsx scripts/seed-topics.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TopicsFileSchema, HistoryFileSchema, toUsSpelling } from "../packages/core/src/index.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const draftPath = path.join(
  root,
  ".planning/phases/02-content-engine-audio-local-dry-run/02-topic-backlog-draft.json",
);
const draft = JSON.parse(readFileSync(draftPath, "utf8"));

const TOP10 = [
  "talk-to-pets-like-people",
  "pushing-your-chair-in",
  "hate-asking-for-help",
  "why-people-ghost",
  "never-post-photos",
  "love-doing-things-alone",
  "friends-have-more-friends",
  "baby-voice-for-dogs",
  "circles-shrink-with-age",
  "liking-gap",
];
const MYTH = [
  "crowds-and-helping",
  "opposites-attract-myth",
  "couples-look-alike",
  "dunbar-150-friends",
  "contagious-yawning",
];
const CONCEPT_KEY_OVERRIDES = {};

const kebab = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join("-");

function conceptKey(slug, concept) {
  if (CONCEPT_KEY_OVERRIDES[slug]) return CONCEPT_KEY_OVERRIDES[slug];
  const head = concept.split("(")[0];
  return kebab(head.split(/\s+/).filter(Boolean).slice(0, 6).join(" "));
}

function family(notes) {
  const m = notes.match(/(?:'([^']+)'|([A-Za-z-]+(?: [A-Za-z-]+)?)) family/i);
  return m ? kebab(m[1] ?? m[2]) : null;
}

const mapped = draft.map((d) => ({
  slug: d.slug,
  series: d.series,
  title: toUsSpelling(d.title),
  hook: toUsSpelling(d.hook),
  concept: d.concept,
  conceptKey: conceptKey(d.slug, d.concept),
  family: family(d.notes),
  mythCheck: MYTH.includes(d.slug),
  sources: d.sources.map((s) => ({
    authors: s.authors,
    year: s.year,
    title: s.title,
    venue: s.venue,
    doi: s.doi_or_url.replace(/^https:\/\/doi\.org\//, ""),
    url: s.doi_or_url,
    verified: s.verified,
  })),
  evidence: d.evidence,
  visualIdea: d.visual_idea,
  notes: d.notes,
  status: "queued",
}));

const bySlug = new Map(mapped.map((t) => [t.slug, t]));
for (const s of [...TOP10, ...MYTH]) if (!bySlug.has(s)) throw new Error(`missing slug ${s}`);
const rest = mapped.filter((t) => !TOP10.includes(t.slug) && !MYTH.includes(t.slug));
const myth = mapped.filter((t) => MYTH.includes(t.slug));
const ordered = [...TOP10.map((s) => bySlug.get(s)), ...rest, ...myth].map((t, i) => ({
  slug: t.slug,
  order: i + 1,
  ...Object.fromEntries(Object.entries(t).filter(([k]) => k !== "slug")),
}));

const file = TopicsFileSchema.parse({ version: 1, topics: ordered });
const seen = new Set();
const dup = file.topics.filter((t) => (seen.has(t.conceptKey) ? true : (seen.add(t.conceptKey), false)));
if (dup.length) throw new Error(`conceptKey collisions: ${dup.map((t) => `${t.slug}:${t.conceptKey}`).join(", ")}`);
const hist = HistoryFileSchema.parse({ version: 1, records: [] });
mkdirSync(path.join(root, "data"), { recursive: true });
writeFileSync(path.join(root, "data/topics.json"), JSON.stringify(file, null, 2) + "\n");
writeFileSync(path.join(root, "data/history.json"), JSON.stringify(hist, null, 2) + "\n");
console.log(`seeded ${file.topics.length} topics`);
