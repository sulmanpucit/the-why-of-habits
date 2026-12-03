import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { ScriptLlm, Topic } from "@pe/core";

/** Repo root (packages/content/src/factcheck -> ../../../..). */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
export const DEFAULT_DENYLIST_PATH = path.join(REPO_ROOT, "data/myth-denylist.json");

const slug = z.string().regex(/^[a-z0-9-]+$/);

export const DenylistEntrySchema = z.object({
  id: slug,
  patterns: z
    .array(z.string().min(1))
    .min(1)
    .refine((ps) => ps.every((p) => isRegex(p)), "every pattern must be a valid regular expression"),
  debunkAllowed: z.boolean(),
  topics: z.array(slug),
  note: z.string(),
});

export const DenylistSchema = z.object({ version: z.literal(1), entries: z.array(DenylistEntrySchema).min(1) });

export type DenylistEntry = z.infer<typeof DenylistEntrySchema>;
export type Denylist = z.infer<typeof DenylistSchema>;

function isRegex(p: string): boolean {
  try {
    new RegExp(p, "i");
    return true;
  } catch {
    return false;
  }
}

/** Loads and validates the myth denylist. Relative paths resolve against the current directory. */
export function loadDenylist(file: string = DEFAULT_DENYLIST_PATH): Denylist {
  return DenylistSchema.parse(JSON.parse(readFileSync(path.resolve(file), "utf8")));
}

/** Phrases that mark a beat as debunking rather than asserting (D-15). Matched case-insensitively. */
export const DEBUNK_CUES = [
  "myth",
  "actually",
  "turns out",
  "not true",
  "isn't true",
  "didn't hold up",
  "doesn't hold up",
  "the opposite",
  "says otherwise",
  "say otherwise",
  "no good evidence",
  "contested",
] as const;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DEBUNK_RE = new RegExp(`\\b(${DEBUNK_CUES.map(escape).join("|")})\\b`, "i");

/** Curly apostrophes become straight ones so "didn’t hold up" still matches. */
const normalize = (t: string) => t.replace(/[‘’]/g, "'");

const sentences = (t: string): string[] => (t.match(/[^.?!]+[.?!]*/g) ?? []).map((s) => s.trim());

export interface DenylistHit {
  entryId: string;
  beatIndex: number;
  action: "reject" | "allow";
}

/**
 * One hit per (entry, beat) whose narration matches any entry pattern. A hit is "allow" only when
 * the entry permits debunking, the topic is a myth-check topic listed on the entry, the script
 * declares myth_stance "debunks", and the same beat carries a debunk cue (or poses the myth as a
 * question). Everything else rejects.
 */
export function checkDenylist(llm: ScriptLlm, topic: Topic, denylist: Denylist): DenylistHit[] {
  const hits: DenylistHit[] = [];
  llm.beats.forEach((beat, beatIndex) => {
    const text = normalize(beat.narration);
    for (const entry of denylist.entries) {
      const res = entry.patterns.map((p) => new RegExp(p, "i"));
      if (!res.some((re) => re.test(text))) continue;
      // A myth posed as a question ("Do opposites really attract?") is framing, not an assertion.
      const asked = sentences(text).some((s) => s.endsWith("?") && res.some((re) => re.test(s)));
      const allow =
        entry.debunkAllowed &&
        topic.mythCheck &&
        entry.topics.includes(topic.slug) &&
        llm.myth_stance === "debunks" &&
        (DEBUNK_RE.test(text) || asked);
      hits.push({ entryId: entry.id, beatIndex, action: allow ? "allow" : "reject" });
    }
  });
  return hits;
}
