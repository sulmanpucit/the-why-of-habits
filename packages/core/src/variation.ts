/**
 * Variation engine (VAR-01..03, VAR-05; D-03, D-04, D-09). Pure and seeded: the same input always
 * gives the same plan. No Node imports and no clock (bundled by Remotion).
 *
 * Choices run in a fixed order, each excluding recent history and relaxing its window only when
 * nothing else remains: archetype+layout, hook pattern, hook beat, accent, music, loop, pacing,
 * beat shortlist. There is no palette: neon is fixed (D-04).
 */
import { BEAT_TYPES } from "./beats";
import type { BeatType } from "./beats";
import { NEON, NEON_ACCENTS } from "./neon";
import { ARCHETYPES, HOOK_PATTERNS, LAYOUTS, VariationPlanSchema } from "./plan";
import type { Archetype, Layout, VariationPlan } from "./plan";
import { hashSeed, mulberry32, pick } from "./rng";
import type { Rng } from "./rng";

export const VARIATION_WINDOWS = {
  /** No archetype+layout pair repeats within the last N videos (VAR-02). */
  archetypeLayout: 6,
  /** Hook pattern not in the last N (VAR-03). */
  hook: 3,
  /** Hook beat differs from the first beat of the last N. */
  hookBeat: 3,
  /** Accent alternates from the previous video. */
  accent: 1,
  /** Music track not in the last N (D-09). */
  music: 8,
  /** Target share of loopable endings (VAR-05). */
  loopShare: 0.3,
  /** Beat types offered to the writer per video (D-03). */
  shortlistSize: 10,
  /** Least-recent-use window for the shortlist fill. */
  shortlistRecency: 5,
  /** A type the previous video used this many times is left out of the next shortlist. */
  heavyUse: 3,
} as const;

/** Beat types that can open a video (first visual of beat 0). */
export const HOOK_BEAT_TYPES = [
  "object-action",
  "crossed-out",
  "eye",
  "kinetic-word",
  "counter",
  "transform",
  "icon-pulse",
  "notification-badge",
] as const satisfies readonly BeatType[];

/** The history fields the engine reads (HistoryRecord is a superset). Oldest record first. */
export interface VariationHistoryRecord {
  archetype: string;
  layout: string;
  hookPattern: string;
  accent?: string;
  musicTrack: string;
  loop: boolean;
  beatTypes?: string[];
}

export interface ChoosePlanInput {
  seed: string;
  topic: { evidence: "robust" | "mixed" | "speculative"; mythCheck: boolean };
  history: readonly VariationHistoryRecord[];
  musicTrackIds: readonly string[];
}

export interface PlanWithNotes {
  plan: VariationPlan;
  /** Windows that had to be relaxed because no candidate remained. */
  relaxed: string[];
}

const LOOP_TAIL_MS = 0;
const DEFAULT_TAIL_MS = 600;

/** Archetypes the topic's evidence can carry (Pattern 5). A myth-check topic is always a myth flip. */
function eligibleArchetypes(topic: ChoosePlanInput["topic"]): Archetype[] {
  if (topic.mythCheck) return ["myth-flip"];
  return ARCHETYPES.filter((a) => {
    if (a === "myth-flip") return topic.evidence === "robust";
    if (a === "experiment-story") return topic.evidence === "robust" || topic.evidence === "mixed";
    return true;
  });
}

/**
 * Candidates minus the excluded set; when that leaves nothing, the least recently used candidates
 * (by `lastUse`, lower = older, -1 = never) and the window name goes into `relaxed`.
 */
function filterOrRelax<T>(
  candidates: readonly T[],
  excluded: (c: T) => boolean,
  lastUse: (c: T) => number,
  name: string,
  relaxed: string[],
): T[] {
  const fresh = candidates.filter((c) => !excluded(c));
  if (fresh.length > 0) return fresh;
  relaxed.push(name);
  const oldest = Math.min(...candidates.map(lastUse));
  return candidates.filter((c) => lastUse(c) === oldest);
}

/** Index of the most recent record matching `match`, or -1. */
function lastIndex<R>(records: readonly R[], match: (r: R) => boolean): number {
  for (let i = records.length - 1; i >= 0; i--) if (match(records[i]!)) return i;
  return -1;
}

function chooseLoop(rng: Rng, history: readonly VariationHistoryRecord[]): boolean {
  const prev = history[history.length - 1];
  if (prev?.loop) return false;
  // Never two in a row: a loop chance of share/(1-share) after a non-loop video gives the target share.
  const target = VARIATION_WINDOWS.loopShare;
  let p = target / (1 - target);
  const recent = history.slice(-10);
  if (recent.length >= 5) {
    const share = recent.filter((r) => r.loop).length / recent.length;
    if (share < target - 0.1) p = 0.8;
    else if (share > target + 0.1) p = 0.1;
  }
  return rng() < p;
}

export function choosePlanWithNotes(input: ChoosePlanInput): PlanWithNotes {
  const { seed, topic, history, musicTrackIds } = input;
  const rng = mulberry32(hashSeed(seed));
  const relaxed: string[] = [];
  const beatHistory = history.filter((r) => Array.isArray(r.beatTypes) && r.beatTypes.length > 0);

  // 1. archetype + layout (VAR-02)
  const pairs: Array<[Archetype, Layout]> = eligibleArchetypes(topic).flatMap((a) => LAYOUTS.map((l) => [a, l] as [Archetype, Layout]));
  const recentPairs = history.slice(-VARIATION_WINDOWS.archetypeLayout);
  const pairUse = ([a, l]: [Archetype, Layout]) => lastIndex(history, (r) => r.archetype === a && r.layout === l);
  const [archetype, layout] = pick(
    rng,
    filterOrRelax(pairs, ([a, l]) => recentPairs.some((r) => r.archetype === a && r.layout === l), pairUse, "archetypeLayout", relaxed),
  );

  // 2. hook pattern (VAR-03)
  const recentHooks = history.slice(-VARIATION_WINDOWS.hook).map((r) => r.hookPattern);
  const hookPattern = pick(
    rng,
    filterOrRelax(HOOK_PATTERNS, (h) => recentHooks.includes(h), (h) => lastIndex(history, (r) => r.hookPattern === h), "hook", relaxed),
  );

  // 3. hook beat: not the first beat of the last 3, and not a type the previous video leaned on
  const prevBeats = beatHistory[beatHistory.length - 1]?.beatTypes ?? [];
  const heavy = new Set(
    [...new Set(prevBeats)].filter((t) => prevBeats.filter((x) => x === t).length >= VARIATION_WINDOWS.heavyUse),
  );
  const recentFirst = beatHistory.slice(-VARIATION_WINDOWS.hookBeat).map((r) => r.beatTypes![0]);
  const firstUse = (t: string) => lastIndex(beatHistory, (r) => r.beatTypes![0] === t);
  let hookPool = filterOrRelax(HOOK_BEAT_TYPES, (t) => recentFirst.includes(t), firstUse, "hookBeat", relaxed);
  if (hookPool.some((t) => !heavy.has(t))) hookPool = hookPool.filter((t) => !heavy.has(t));
  const hookBeat: BeatType = pick(rng, hookPool);

  // 4. accent alternates (D-04: only the two neon accents)
  const prevAccent = history[history.length - 1]?.accent;
  const accent = prevAccent === undefined ? NEON.accent : (NEON_ACCENTS.find((a) => a !== prevAccent) ?? NEON.accent);

  // 5. music (D-09)
  const tracks = [...new Set(musicTrackIds)].sort();
  let musicTrack = "generated";
  if (tracks.length > 0) {
    const recentTracks = history.slice(-VARIATION_WINDOWS.music).map((r) => r.musicTrack);
    musicTrack = pick(
      rng,
      filterOrRelax(tracks, (t) => recentTracks.includes(t), (t) => lastIndex(history, (r) => r.musicTrack === t), "music", relaxed),
    );
  }

  // 6. loop (VAR-05) and 7. pacing
  const loop = chooseLoop(rng, history);
  const beats = 5 + Math.floor(rng() * 3);
  const pacing = { beats, tailMs: loop ? LOOP_TAIL_MS : DEFAULT_TAIL_MS };

  // 8. beat shortlist: hook beat + least recently used types, the previous video's heavy types left out
  const size = VARIATION_WINDOWS.shortlistSize;
  let pool: BeatType[] = BEAT_TYPES.filter((t) => t !== hookBeat);
  const light = pool.filter((t) => !heavy.has(t));
  if (light.length >= size - 1) pool = light;
  else if (heavy.size > 0) relaxed.push("shortlistHeavy");
  const recency = beatHistory.slice(-VARIATION_WINDOWS.shortlistRecency);
  const lastUsed = (t: string) => lastIndex(recency, (r) => r.beatTypes!.includes(t));
  const ranked = pool
    .map((t) => ({ t, use: lastUsed(t), tie: rng() }))
    .sort((a, b) => a.use - b.use || a.tie - b.tie)
    .map((x) => x.t);
  const beatShortlist = [hookBeat, ...ranked.slice(0, size - 1)];

  const plan = VariationPlanSchema.parse({
    seed,
    archetype,
    hookPattern,
    layout,
    accent,
    pacing,
    loop,
    beatShortlist,
    hookBeat,
    musicTrack,
  });
  return { plan, relaxed };
}

/** The seeded plan for one video (VAR-01). */
export function choosePlan(input: ChoosePlanInput): VariationPlan {
  return choosePlanWithNotes(input).plan;
}
