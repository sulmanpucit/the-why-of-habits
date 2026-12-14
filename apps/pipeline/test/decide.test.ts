import { describe, expect, it } from "vitest";
import type { LedgerEntry, RunManifest } from "@pe/core";
import { decideAction } from "../src/ops/decide";

const m = (status: RunManifest["status"]): RunManifest => ({
  version: 1,
  date: "2026-12-14",
  mode: "dry",
  status,
  topicAttempts: [],
  cleared: false,
  updatedAt: "x",
});

describe("decideAction", () => {
  it("no manifest -> full", () => {
    expect(decideAction({ manifest: null, renderRunStatus: null }).action).toBe("full");
  });
  for (const s of ["queued", "in_progress", "waiting", "requested", "pending"]) {
    it(`rendering + ${s} -> skip`, () => {
      const d = decideAction({ manifest: m("rendering"), renderRunStatus: s });
      expect(d).toEqual({ action: "skip", reason: "primary in progress" });
    });
  }
  it("rendering + completed/null -> full (crashed)", () => {
    expect(decideAction({ manifest: m("rendering"), renderRunStatus: "completed" }).reason).toBe("previous render crashed");
    expect(decideAction({ manifest: m("rendering"), renderRunStatus: null }).action).toBe("full");
  });
  for (const s of ["rendered", "dry-complete", "scheduled", "verified-public", "expired", "approval-rejected"] as const) {
    it(`${s} -> skip`, () => {
      expect(decideAction({ manifest: m(s), renderRunStatus: null }).action).toBe("skip");
    });
  }
  it("backup skips exhausted day (D-01 interpretation of D-05 cap)", () => {
    for (const rs of [null, "completed", "in_progress"]) {
      const d = decideAction({ manifest: m("exhausted"), renderRunStatus: rs });
      expect(d).toEqual({ action: "skip", reason: "exhausted: 3-topic cap reached for today" });
    }
  });
  it("failed -> full", () => {
    expect(decideAction({ manifest: m("failed"), renderRunStatus: null }).action).toBe("full");
  });
});

const led = (state: LedgerEntry["state"], assertOk?: boolean): LedgerEntry => ({
  version: 1,
  date: "2026-12-14",
  slug: "s",
  tag: "pe-2026-12-14",
  state,
  attempts: [],
  ...(assertOk === undefined ? {} : { assert: { ok: assertOk, reasons: [] } }),
});
const rendered = (): RunManifest => ({ ...m("rendered"), mode: "live", renderRunId: "111" });

describe("decideAction publish-only (D-06, D-10)", () => {
  it("rendered in dry mode -> skip", () => {
    expect(decideAction({ manifest: m("rendered"), renderRunStatus: null }).action).toBe("skip");
  });
  it("ledger scheduled/verified-public -> skip regardless of manifest", () => {
    for (const s of ["scheduled", "verified-public"] as const) {
      expect(decideAction({ manifest: rendered(), renderRunStatus: "completed", ledger: led(s), mode: "live" }).action).toBe("skip");
      expect(decideAction({ manifest: null, renderRunStatus: null, ledger: led(s), mode: "live" }).action).toBe("skip");
    }
  });
  for (const s of ["queued", "in_progress", "waiting", "requested", "pending"]) {
    it(`rendered live + ${s} -> skip awaiting`, () => {
      const d = decideAction({ manifest: rendered(), renderRunStatus: s, mode: "live" });
      expect(d).toEqual({ action: "skip", reason: "awaiting approval or publishing" });
    });
  }
  it("owner rejection -> skip and mark approval-rejected", () => {
    const d = decideAction({ manifest: rendered(), renderRunStatus: "completed", approval: "rejected", mode: "live" });
    expect(d).toMatchObject({ action: "skip", reason: "owner rejected approval", markStatus: "approval-rejected" });
  });
  it("completed, no ledger or attempting -> publish-only with render run id", () => {
    for (const ledger of [null, led("attempting")]) {
      const d = decideAction({ manifest: rendered(), renderRunStatus: "completed", approval: "approved", ledger, mode: "live" });
      expect(d).toMatchObject({ action: "publish-only", renderRunId: "111" });
    }
  });
  it("ledger failed with assert.ok false -> skip; without assert -> publish-only", () => {
    const base = { manifest: rendered(), renderRunStatus: "completed", mode: "live" as const };
    expect(decideAction({ ...base, ledger: led("failed", false) }).action).toBe("skip");
    expect(decideAction({ ...base, ledger: led("failed") }).action).toBe("publish-only");
  });
});
