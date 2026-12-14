import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { LedgerEntry } from "@pe/core";
import { describe, expect, it } from "vitest";
import { findLedgerBySlotDate, readLedger, takenSlotDates, writeLedger } from "../src/ledger";

const dir = () => mkdtempSync(path.join(tmpdir(), "ledger-"));
const entry = (date: string, over: Partial<LedgerEntry> = {}): LedgerEntry => ({
  version: 1,
  date,
  slug: "s",
  tag: `pe-${date}`,
  state: "scheduled",
  attempts: [],
  ...over,
});

describe("ledger", () => {
  it("round-trips and returns null when absent", async () => {
    const d = dir();
    expect(await readLedger(d, "2026-12-14")).toBeNull();
    const e = entry("2026-12-14", { slot: "2026-12-14T23:00:00.000Z", videoId: "v" });
    await writeLedger(d, e);
    expect(await readLedger(d, "2026-12-14")).toEqual(e);
  });

  it("validates on write and read", async () => {
    const d = dir();
    await expect(writeLedger(d, { ...entry("2026-12-14"), state: "nope" } as never)).rejects.toThrow();
    mkdirSync(path.join(d, "ledger"));
    writeFileSync(path.join(d, "ledger", "2026-12-14.json"), "{\"bad\":1}");
    await expect(readLedger(d, "2026-12-14")).rejects.toThrow();
  });

  it("takenSlotDates counts only live states with a slot", async () => {
    const d = dir();
    await writeLedger(d, entry("2026-12-10", { state: "attempting", slot: "2026-12-11T23:00:00.000Z" }));
    await writeLedger(d, entry("2026-12-11", { state: "scheduled", slot: "2026-12-12T23:00:00.000Z" }));
    await writeLedger(d, entry("2026-12-12", { state: "verified-public", slot: "2026-12-13T23:00:00.000Z" }));
    await writeLedger(d, entry("2026-12-13", { state: "failed", slot: "2026-12-14T23:00:00.000Z" }));
    await writeLedger(d, entry("2026-12-14", { state: "expired", slot: "2026-12-15T23:00:00.000Z" }));
    await writeLedger(d, entry("2026-12-15", { state: "attempting" }));
    expect([...(await takenSlotDates(d))].sort()).toEqual(["2026-12-11", "2026-12-12", "2026-12-13"]);
  });

  it("finds by slot date across run dates", async () => {
    const d = dir();
    await writeLedger(d, entry("2026-12-13", { slot: "2026-12-15T23:00:00.000Z" }));
    expect((await findLedgerBySlotDate(d, "2026-12-15"))?.date).toBe("2026-12-13");
    expect(await findLedgerBySlotDate(d, "2026-12-16")).toBeNull();
  });

  it("rejects invalid dates before building paths", async () => {
    const d = dir();
    await expect(readLedger(d, "2026-1-1")).rejects.toThrow("invalid date");
    await expect(readLedger(d, "../x")).rejects.toThrow("invalid date");
    await expect(writeLedger(d, entry("../x" as never))).rejects.toThrow();
    await expect(findLedgerBySlotDate(d, "../x")).rejects.toThrow("invalid date");
  });
});
