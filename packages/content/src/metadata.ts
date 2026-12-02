import { toUsSpelling } from "@pe/core";
import type { Script, Source, Topic } from "@pe/core";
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
  const names = authors
    .split(/;|&|\band\b|,/)
    .map((n) => n.trim())
    .filter((n) => n && !/^([A-Z]\.?\s?)+$/.test(n));
  const first = (names[0] ?? authors).trim();
  const surname = first.includes(" ") ? first.split(/\s+/).pop()! : first;
  return names.length > 1 ? `${surname} et al.` : surname;
}

function sourceLine(s: Source): string {
  return `${authorPart(s.authors)} (${s.year}). ${s.title}. ${s.venue}. https://doi.org/${s.doi}`;
}

function conceptTags(conceptKey: string): string[] {
  const words = conceptKey.split("-").filter((w) => /^[a-z]+$/.test(w));
  const tags: string[] = [];
  const camel = words.map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  if (camel) tags.push(`#${camel}`.slice(0, 30));
  const longest = [...words].sort((a, b) => b.length - a.length)[0];
  if (longest && longest.length >= 4) tags.push(`#${longest[0].toUpperCase()}${longest.slice(1)}`);
  return tags.slice(0, 2);
}

export function buildMetadata(args: {
  topic: Topic;
  script: Script;
  sources: Source[];
  voice: { provider: string; voice: string };
}): { title: string; description: string; hashtags: string[] } {
  const { topic, script, sources } = args;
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
    ...(sources.length ? sources.map((s) => strip(sourceLine(s))) : [NO_SOURCES_LINE]),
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
