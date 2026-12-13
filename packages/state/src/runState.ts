import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { RunManifestSchema } from "@pe/core";
import type { HistoryRecord, RecordIntent, RunManifest, Topic } from "@pe/core";
import { FAILURE_COOLDOWN_DAYS, MAX_FAILED_ATTEMPTS } from "./select";
import type { StateStore } from "./store";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** Resolve runs/<date>/manifest.json under stateDir; rejects bad dates and any escape (T-03-01-01). */
function manifestPath(stateDir: string, date: string): string {
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) throw new Error(`invalid date: ${date}`);
  const root = path.resolve(stateDir);
  const full = path.resolve(root, "runs", date, "manifest.json");
  const rel = path.relative(root, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`manifest path outside state dir: ${date}`);
  return full;
}

export async function readManifest(stateDir: string, date: string): Promise<RunManifest | null> {
  const file = manifestPath(stateDir, date);
  if (!existsSync(file)) return null;
  return RunManifestSchema.parse(JSON.parse(await readFile(file, "utf8")));
}

export async function writeManifest(stateDir: string, m: RunManifest): Promise<void> {
  const file = manifestPath(stateDir, m.date);
  const data = RunManifestSchema.parse(m);
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  await writeFile(tmp, JSON.stringify(data, null, 2) + "\n");
  await rename(tmp, file);
}

/** Apply a deferred record intent to state (D-10: success is recorded at publish time, not render time). */
export async function applyIntent(store: StateStore, intent: RecordIntent): Promise<void> {
  switch (intent.kind) {
    case "success": {
      const history = await store.loadHistory();
      if (!history.some((h) => h.runId === intent.historyRecord.runId)) {
        await store.appendHistory({ ...intent.historyRecord, mode: "published" });
      }
      await store.markTopic(intent.slug, "used", { date: intent.date });
      return;
    }
    case "failure":
      await store.recordFailure(intent.slug, { date: intent.date, reason: intent.reason });
      return;
    case "rejected":
      await store.markTopic(intent.slug, "rejected", { reason: intent.reason });
      return;
    case "none":
      return;
  }
}

/** Topics the daily run could still auto-select: queued, not parked, not cooling down, not used, not excluded. */
export function countUsableTopics(
  topics: Topic[],
  history: HistoryRecord[],
  date: string,
  exclude: Set<string> = new Set(),
): number {
  const used = new Set(history.map((h) => h.slug));
  return topics.filter((t) => {
    if (t.status !== "queued" || used.has(t.slug) || exclude.has(t.slug)) return false;
    if ((t.failedAttempts ?? 0) >= MAX_FAILED_ATTEMPTS) return false;
    if (t.lastFailure !== undefined) {
      const days = Math.abs(Date.parse(t.lastFailure.date) - Date.parse(date)) / DAY_MS;
      if (days < FAILURE_COOLDOWN_DAYS) return false;
    }
    return true;
  }).length;
}

/** Slugs rendered and awaiting publish: manifests with status "rendered" dated within lookbackDays up to `date`. */
export async function pendingSlugs(stateDir: string, date: string, lookbackDays = 5): Promise<string[]> {
  manifestPath(stateDir, date); // validates date
  const runsDir = path.resolve(stateDir, "runs");
  if (!existsSync(runsDir)) return [];
  const end = Date.parse(date);
  const out: string[] = [];
  for (const name of (await readdir(runsDir)).sort()) {
    if (!DATE_RE.test(name)) continue;
    const t = Date.parse(name);
    if (Number.isNaN(t) || t > end || end - t > lookbackDays * DAY_MS) continue;
    const m = await readManifest(stateDir, name);
    if (m && m.status === "rendered" && m.slug) out.push(m.slug);
  }
  return out;
}
