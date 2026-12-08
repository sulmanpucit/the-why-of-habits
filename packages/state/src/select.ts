import { createHash } from "node:crypto";
import type { HistoryRecord, Topic } from "@pe/core";
import { tokenJaccard } from "@pe/core";

export const CONCEPT_JACCARD_MAX = 0.6;
export const FAMILY_SPACING_DAYS = 21;
export const SERIES_AVOID_LAST = 2;
const LAUNCH_ORDER_MAX = 10;
/** A topic that failed closed is skipped by automatic selection for this many days. */
export const FAILURE_COOLDOWN_DAYS = 3;
/** After this many failed runs a topic is parked: never auto-picked until the owner resets it. */
export const MAX_FAILED_ATTEMPTS = 3;
const DAY_MS = 86_400_000;

export type UnavailableReason = "unknown" | "used" | "rejected" | "duplicate-concept" | "exhausted";

export class TopicUnavailableError extends Error {
  readonly reason: UnavailableReason;
  constructor(reason: UnavailableReason, detail?: string) {
    super(`topic unavailable: ${reason}${detail ? ` (${detail})` : ""}`);
    this.name = "TopicUnavailableError";
    this.reason = reason;
  }
}

export interface SelectOpts {
  date: string;
  seed: string;
  slug?: string;
}

function isDuplicateConcept(t: Topic, history: HistoryRecord[]): boolean {
  return history.some(
    (h) => h.conceptKey === t.conceptKey || tokenJaccard(t.concept, h.concept) >= CONCEPT_JACCARD_MAX,
  );
}

function hash(seed: string, slug: string): string {
  return createHash("sha256").update(seed + slug).digest("hex");
}

function daysBetween(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / DAY_MS;
}

function check(t: Topic, history: HistoryRecord[]): UnavailableReason | null {
  if (t.status === "rejected") return "rejected";
  if (t.status === "used" || history.some((h) => h.slug === t.slug)) return "used";
  if (isDuplicateConcept(t, history)) return "duplicate-concept";
  return null;
}

/**
 * Automatic selection only (explicit --topic bypasses this): skip parked topics and topics still in
 * their failure cool-down, so one hard topic can never block the daily run (Phase 2 verification).
 */
function autoSkip(t: Topic, date: string): boolean {
  if ((t.failedAttempts ?? 0) >= MAX_FAILED_ATTEMPTS) return true;
  return t.lastFailure !== undefined && daysBetween(t.lastFailure.date, date) < FAILURE_COOLDOWN_DAYS;
}

export function selectNextTopic(topics: Topic[], history: HistoryRecord[], opts: SelectOpts): Topic {
  if (opts.slug !== undefined) {
    const t = topics.find((x) => x.slug === opts.slug);
    if (!t) throw new TopicUnavailableError("unknown", opts.slug);
    const why = check(t, history);
    if (why) throw new TopicUnavailableError(why, opts.slug);
    return t;
  }

  const eligible = topics.filter((t) => check(t, history) === null && !autoSkip(t, opts.date));
  const byOrder = (a: Topic, b: Topic) => a.order - b.order;

  // Launch phase: the top ten run in fixed order.
  const launch = eligible.filter((t) => t.order <= LAUNCH_ORDER_MAX).sort(byOrder);
  if (launch.length > 0) return launch[0];

  // Family spacing.
  const spaced = eligible.filter(
    (t) =>
      t.family === null ||
      !history.some((h) => h.family === t.family && daysBetween(h.date, opts.date) < FAMILY_SPACING_DAYS),
  );
  if (spaced.length === 0) throw new TopicUnavailableError("exhausted");

  // Series rotation: avoid the series of the last N records when possible.
  const recent = new Set(history.slice(-SERIES_AVOID_LAST).map((h) => h.series));
  const rotated = spaced.filter((t) => !recent.has(t.series));
  const pool = rotated.length > 0 ? rotated : spaced;

  const seriesCount = (s: string) => history.filter((h) => h.series === s).length;
  const sorted = [...pool].sort(
    (a, b) =>
      seriesCount(a.series) - seriesCount(b.series) ||
      a.order - b.order ||
      hash(opts.seed, a.slug).localeCompare(hash(opts.seed, b.slug)),
  );
  return sorted[0];
}
