import { toUsSpelling } from "@pe/core";
import type { Script, Topic } from "@pe/core";
import { seriesHashtag } from "./series";

export const DISCLAIMER_LINE = "General psychology, not medical advice.";
export const AI_LINE = "Script and voice are AI-assisted.";
const NO_SOURCES_LINE = "See the research linked in the series notes.";
const MAX_DESCRIPTION_BYTES = 5000;

const strip = (s: string) => toUsSpelling(s).replace(/[<>]/g, "").trim();

function firstSentence(text: string): string {
  const t = text.trim();
  const m = t.match(/^.*?[.!?](?=\s|$)/s);
  return (m ? m[0] : t).trim();
}

function authorPart(authors: string): string {
  // Backlog format "Family, Given; Family, Given" (and a lone "Family, Given"): count by ";".
  const parts = authors.split(";").map((a) => a.trim()).filter(Boolean);
  if (parts.length > 1 || parts[0]?.split(",").length === 2) {
    const surname = (parts[0] ?? authors).split(",")[0]!.trim();
    return parts.length > 1 ? `${surname} et al.` : surname;
  }
  const names = authors
    .split(/;|&|\band\b|,/)
    .map((n) => n.trim())
    .filter((n) => n && !/^([A-Z]\.?\s?)+$/.test(n));
  const first = (names[0] ?? authors).trim();
  const surname = first.includes(" ") ? first.split(/\s+/).pop()! : first;
  return names.length > 1 ? `${surname} et al.` : surname;
}

/** What a description citation needs; both topic `Source` and Crossref `VerifiedSource` fit. */
export interface CitableSource {
  authors: string;
  year: number | null;
  title: string;
  venue: string;
  doi: string;
}

function sourceLine(s: CitableSource): string {
  // Crossref titles sometimes end with a period; avoid "Title.." in the description.
  const title = s.title.trim().replace(/\.+$/, "");
  return `${authorPart(s.authors)} (${s.year ?? "n.d."}). ${title}. ${s.venue}. https://doi.org/${s.doi}`;
}

const FURTHER_READING = "Further reading:";

const TAG_STOPWORDS = new Set(["a", "an", "and", "as", "at", "for", "in", "of", "on", "or", "the", "to", "with"]);
const TAG_MAX_BODY = 28;

/** One readable concept tag built from whole words (never cut mid-word), filler words dropped. */
function conceptTags(conceptKey: string): string[] {
  const words = conceptKey.split("-").filter((w) => /^[a-z]+$/.test(w) && !TAG_STOPWORDS.has(w));
  let body = "";
  for (const w of words) {
    const next = body + w[0].toUpperCase() + w.slice(1);
    if (next.length > TAG_MAX_BODY) break;
    body = next;
  }
  return body ? [`#${body}`] : [];
}

/**
 * YouTube metadata (META-01, R-9). FACT-06: `cited` are the sources verified in this run that a
 * supported claim cites, in claim order; `background` are the other verified sources, listed as
 * "Further reading" only when nothing is cited. Only what the caller passes is listed, so an
 * unverified source never appears. The legacy `sources` argument maps to `cited`.
 */
export function buildMetadata(args: {
  topic: Topic;
  script: Script;
  cited?: CitableSource[];
  background?: CitableSource[];
  /** @deprecated plan 02-05 signature; treated as `cited`. */
  sources?: CitableSource[];
  voice: { provider: string; voice: string };
}): { title: string; description: string; hashtags: string[] } {
  const { topic, script } = args;
  const cited = args.cited ?? args.sources ?? [];
  const background = args.background ?? [];
  const title = strip(topic.title);
  if (title.length >= 100) throw new Error(`title too long (${title.length} chars, max 99)`);

  const scenes = script.scenes;
  const hook = strip(firstSentence(scenes[0]?.narration ?? ""));
  const payoffScene = [...scenes].reverse().find((s) => s.role === "payoff") ?? scenes[scenes.length - 1];
  const takeaway = strip(firstSentence(payoffScene?.narration ?? ""));

  const tags = [...new Set(["#Shorts", seriesHashtag(topic.series), "#Psychology", ...conceptTags(topic.conceptKey)])].slice(0, 5);

  const lines = [
    hook,
    "",
    takeaway,
    "",
    "Sources:",
    ...(cited.length
      ? cited.map((s) => strip(sourceLine(s)))
      : background.length
        ? [FURTHER_READING, ...background.map((s) => strip(sourceLine(s)))]
        : [NO_SOURCES_LINE]),
    "",
    `Series: ${strip(topic.series)}`,
    DISCLAIMER_LINE,
    AI_LINE,
    "",
    tags.join(" "),
  ];
  const description = toUsSpelling(lines.join("\n")).replace(/[<>]/g, "");
  if (Buffer.byteLength(description, "utf8") > MAX_DESCRIPTION_BYTES) {
    throw new Error("description exceeds 5000 bytes");
  }
  return { title, description, hashtags: tags };
}
