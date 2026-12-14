import { describe, expect, it } from "vitest";
import type { RunManifest } from "@pe/core";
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
