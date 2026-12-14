import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { LedgerEntrySchema } from "@pe/core";
import type { LedgerEntry } from "@pe/core";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const LIVE_STATES = new Set(["attempting", "scheduled", "verified-public"]);

function checkDate(date: string): void {
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) throw new Error(`invalid date: ${date}`);
}

/** Resolve ledger/<date>.json under stateDir; rejects bad dates and any escape. */
function ledgerPath(stateDir: string, date: string): string {
  checkDate(date);
  const root = path.resolve(stateDir);
  const full = path.resolve(root, "ledger", `${date}.json`);
  const rel = path.relative(root, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`ledger path outside state dir: ${date}`);
  return full;
}

export async function readLedger(stateDir: string, date: string): Promise<LedgerEntry | null> {
  const file = ledgerPath(stateDir, date);
  if (!existsSync(file)) return null;
  return LedgerEntrySchema.parse(JSON.parse(await readFile(file, "utf8")));
}

export async function writeLedger(stateDir: string, entry: LedgerEntry): Promise<void> {
  const data = LedgerEntrySchema.parse(entry);
  const file = ledgerPath(stateDir, data.date);
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  await writeFile(tmp, JSON.stringify(data, null, 2) + "\n");
  await rename(tmp, file);
}

async function allEntries(stateDir: string): Promise<LedgerEntry[]> {
  const dir = path.resolve(stateDir, "ledger");
  if (!existsSync(dir)) return [];
  const out: LedgerEntry[] = [];
  for (const name of (await readdir(dir)).sort()) {
    const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(name);
    if (!m) continue;
    const e = await readLedger(stateDir, m[1]);
    if (e) out.push(e);
  }
  return out;
}

/** Slot dates (YYYY-MM-DD) held by entries in state attempting/scheduled/verified-public (D-10). */
export async function takenSlotDates(stateDir: string): Promise<Set<string>> {
  const out = new Set<string>();
  for (const e of await allEntries(stateDir)) {
    if (e.slot && LIVE_STATES.has(e.state)) out.add(e.slot.slice(0, 10));
  }
  return out;
}

export async function findLedgerBySlotDate(stateDir: string, slotDate: string): Promise<LedgerEntry | null> {
  checkDate(slotDate);
  for (const e of await allEntries(stateDir)) {
    if (e.slot && e.slot.slice(0, 10) === slotDate) return e;
  }
  return null;
}
