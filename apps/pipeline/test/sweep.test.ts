import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { LedgerEntry, RunManifest } from "@pe/core";
import { classifyStaleRendered, selectExpired, sweep } from "../src/commands/ops-sweep";

const TODAY = "2026-12-17";
const NOW = new Date("2026-12-17T12:00:00Z");
const REPO = "owner/repo";

const man = (date: string, extra: Partial<RunManifest> = {}): RunManifest => ({
  version: 1,
  date,
  mode: "live",
  status: "rendered",
  renderRunId: "111",
  topicAttempts: [],
  cleared: true,
  updatedAt: "2026-12-14T06:00:00.000Z",
  ...extra,
});
const led = (state: LedgerEntry["state"]): LedgerEntry => ({
  version: 1,
  date: "2026-12-15",
  slug: "s",
  tag: "pe-2026-12-15",
  state,
  attempts: [],
});

describe("selectExpired", () => {
  it("returns only runs older than maxAgeHours", () => {
    const runs = [
      { databaseId: 1, createdAt: new Date(NOW.getTime() - 100 * 3_600_000).toISOString() },
      { databaseId: 2, createdAt: new Date(NOW.getTime() - 10 * 3_600_000).toISOString() },
    ];
    expect(selectExpired(runs, NOW)).toEqual([1]);
    expect(selectExpired(runs, NOW, 5)).toEqual([1, 2]);
  });
});

describe("classifyStaleRendered", () => {
  const base = { ledger: null, runStatus: "completed", approval: null, today: TODAY } as const;
  it("leave: not rendered, dry, today", () => {
    expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15", { status: "expired" }) })).toBe("leave");
    expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15", { mode: "dry" }) })).toBe("leave");
    expect(classifyStaleRendered({ ...base, manifest: man(TODAY) })).toBe("leave");
  });
  it("leave: run still in flight", () => {
    for (const s of ["queued", "in_progress", "waiting", "requested", "pending"]) {
      expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15"), runStatus: s })).toBe("leave");
    }
  });
  it("approval rejected -> approval-rejected", () => {
    expect(classifyStaleRendered({ ...base, manifest: man("2026-12-14"), approval: "rejected" })).toBe("approval-rejected");
  });
  it("completed or null run, ledger null or failed -> expired", () => {
    expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15") })).toBe("expired");
    expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15"), runStatus: null })).toBe("expired");
    expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15"), ledger: led("failed") })).toBe("expired");
  });
  it("ledger attempting/scheduled/verified-public -> leave", () => {
    for (const s of ["attempting", "scheduled", "verified-public"] as const) {
      expect(classifyStaleRendered({ ...base, manifest: man("2026-12-15"), ledger: led(s) })).toBe("leave");
    }
  });
});

describe("sweep", () => {
  const mk = () => mkdtempSync(path.join(os.tmpdir(), "sweep-"));
  const seed = (dir: string, m: RunManifest) => {
    mkdirSync(path.join(dir, "runs", m.date), { recursive: true });
    writeFileSync(path.join(dir, "runs", m.date, "manifest.json"), JSON.stringify(m));
  };
  const status = (dir: string, date: string) =>
    JSON.parse(readFileSync(path.join(dir, "runs", date, "manifest.json"), "utf8")).status as string;
  const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

  const go = async (
    dir: string,
    o: {
      gh?: (args: string[]) => Promise<{ stdout: string; code: number }>;
      statuses?: Record<string, string | null>;
      approvals?: Record<string, "approved" | "rejected" | null>;
    } = {},
  ) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const gh = vi.fn(o.gh ?? (async () => ({ stdout: "[]", code: 0 })));
    try {
      const r = await sweep(
        { stateDir: dir, date: TODAY, resultPath: path.join(dir, "out", "sweep.json"), repo: REPO },
        {
          gh,
          runStatus: async (id) => o.statuses?.[id] ?? null,
          runApproval: async (id) => o.approvals?.[id] ?? null,
          now: () => NOW,
        },
      );
      return { r, gh };
    } finally {
      log.mockRestore();
      err.mockRestore();
    }
  };

  it("cancels only the 100 h waiting run and expires the matching manifest", async () => {
    const dir = mk();
    seed(dir, man("2026-12-14", { renderRunId: "500" }));
    seed(dir, man("2026-12-16", { renderRunId: "600", publishRunId: "601" }));
    const calls: string[][] = [];
    const { r } = await go(dir, {
      gh: async (args) => {
        calls.push(args);
        if (args[1] === "list") {
          return {
            stdout: JSON.stringify([
              { databaseId: 500, createdAt: hoursAgo(100) },
              { databaseId: 601, createdAt: hoursAgo(10) },
            ]),
            code: 0,
          };
        }
        return { stdout: "", code: 0 };
      },
      statuses: { "601": "waiting" },
    });
    expect(calls.filter((c) => c[1] === "cancel")).toEqual([["run", "cancel", "500", "--repo", REPO]]);
    expect(r.exitCode).toBe(0);
    expect(status(dir, "2026-12-14")).toBe("expired");
    expect(status(dir, "2026-12-16")).toBe("rendered");
  });

  it("concurrency-cancelled day expires; waiting day and today untouched", async () => {
    const dir = mk();
    seed(dir, man("2026-12-15", { renderRunId: "111" }));
    seed(dir, man("2026-12-16", { renderRunId: "222" }));
    seed(dir, man(TODAY, { renderRunId: "333" }));
    await go(dir, { statuses: { "111": "completed", "222": "waiting", "333": "completed" } });
    expect(status(dir, "2026-12-15")).toBe("expired");
    expect(status(dir, "2026-12-16")).toBe("rendered");
    expect(status(dir, TODAY)).toBe("rendered");
  });

  it("rejected past day -> approval-rejected; no topic/history/ledger writes; exit 0", async () => {
    const dir = mk();
    seed(dir, man("2026-12-14", { renderRunId: "111" }));
    const { r } = await go(dir, { statuses: { "111": "completed" }, approvals: { "111": "rejected" } });
    expect(status(dir, "2026-12-14")).toBe("approval-rejected");
    expect(r.exitCode).toBe(0);
    expect(r.changed).toEqual({ "2026-12-14": "approval-rejected" });
    for (const f of ["topics.json", "history.json", "ledger"]) expect(existsSync(path.join(dir, f))).toBe(false);
    expect(JSON.parse(readFileSync(path.join(dir, "out", "sweep.json"), "utf8"))).toMatchObject({ job: "sweep", exitCode: 0 });
  });

  it("gh list failure -> exit 0, other work continues; one cancel failure does not stop the rest", async () => {
    const dir = mk();
    seed(dir, man("2026-12-15", { renderRunId: "111" }));
    const failed = await go(dir, { gh: async () => ({ stdout: "", code: 1 }), statuses: { "111": "completed" } });
    expect(failed.r.exitCode).toBe(0);
    expect(status(dir, "2026-12-15")).toBe("expired");

    const dir2 = mk();
    seed(dir2, man("2026-12-14", { renderRunId: "7" }));
    seed(dir2, man("2026-12-15", { renderRunId: "8" }));
    const { r } = await go(dir2, {
      gh: async (args) =>
        args[1] === "list"
          ? { stdout: JSON.stringify([{ databaseId: 7, createdAt: hoursAgo(90) }, { databaseId: 8, createdAt: hoursAgo(91) }]), code: 0 }
          : { stdout: "", code: args[2] === "7" ? 1 : 0 },
    });
    expect(r.cancelled).toEqual([8]);
    expect(status(dir2, "2026-12-15")).toBe("expired");
  });
});
