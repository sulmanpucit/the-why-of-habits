import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { classifyTokenError, preflight } from "../src/commands/ops-preflight";

const mk = () => mkdtempSync(path.join(os.tmpdir(), "pf-"));

describe("classifyTokenError", () => {
  it("maps known tokens", () => {
    expect(classifyTokenError("x invalid_grant y")).toBe("invalid_grant");
    expect(classifyTokenError("invalid_client")).toBe("invalid_client");
    expect(classifyTokenError("unauthorized_client")).toBe("unauthorized_client");
    expect(classifyTokenError("ECONNRESET")).toBe("error");
  });
});

describe("preflight", () => {
  it("dead token -> 16, no raw message leaks", async () => {
    const dir = mk();
    const resultPath = path.join(dir, "pre.json");
    const SECRET = ["ya", "29.FAKE-SECRET-TOKEN-123456"].join("");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const runStatus = vi.fn();
    const r = await preflight(
      { stateDir: dir, date: "2026-12-14", resultPath },
      { checkToken: async () => ({ ok: false, error: `invalid_grant ${SECRET}` }), runStatus },
    );
    const out = readFileSync(resultPath, "utf8");
    const printed = JSON.stringify([...spy.mock.calls, ...log.mock.calls]);
    spy.mockRestore();
    log.mockRestore();
    expect(r.exitCode).toBe(16);
    expect(JSON.parse(out)).toMatchObject({ exitName: "tokenDead", reason: "invalid_grant", exitCode: 16 });
    expect(out).not.toContain(SECRET);
    expect(printed).not.toContain(SECRET);
    expect(runStatus).not.toHaveBeenCalled();
  });

  it("ok token, no manifest -> full, no run lookup", async () => {
    const dir = mk();
    const runStatus = vi.fn();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await preflight(
      { stateDir: dir, date: "2026-12-14", resultPath: path.join(dir, "o.json") },
      { checkToken: async () => ({ ok: true, channelTitle: "c" }), runStatus },
    );
    log.mockRestore();
    expect(r).toMatchObject({ exitCode: 0, action: "full" });
    expect(runStatus).not.toHaveBeenCalled();
  });
});

describe("token reminder (D-15)", () => {
  const NOW = new Date("2026-12-14T12:00:00Z");
  const minted = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
  const seed = (dir: string, s: Record<string, unknown>) =>
    writeFileSync(path.join(dir, "ops.json"), JSON.stringify({ version: 1, ...s }));
  const go = async (dir: string, openReminder: () => Promise<void>) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await preflight(
      { stateDir: dir, date: "2026-12-14", resultPath: path.join(dir, "o.json") },
      { checkToken: async () => ({ ok: true, channelTitle: "c" }), runStatus: vi.fn(), now: () => NOW, openReminder },
    );
    log.mockRestore();
    err.mockRestore();
    return r;
  };

  it("149 days -> no reminder", async () => {
    const dir = mk();
    seed(dir, { tokenMintedAt: minted(149) });
    const open = vi.fn(async () => {});
    await go(dir, open);
    expect(open).not.toHaveBeenCalled();
  });

  it("150 days -> reminder once, reminderOpenedAt persisted", async () => {
    const dir = mk();
    seed(dir, { tokenMintedAt: minted(150) });
    const open = vi.fn(async () => {});
    await go(dir, open);
    await go(dir, open);
    expect(open).toHaveBeenCalledTimes(1);
    expect(JSON.parse(readFileSync(path.join(dir, "ops.json"), "utf8")).reminderOpenedAt).toBe(NOW.toISOString());
  });

  it("already set -> no reminder", async () => {
    const dir = mk();
    seed(dir, { tokenMintedAt: minted(170), reminderOpenedAt: minted(5) });
    const open = vi.fn(async () => {});
    await go(dir, open);
    expect(open).not.toHaveBeenCalled();
  });

  it("reminder throwing -> exit code still 0", async () => {
    const dir = mk();
    seed(dir, { tokenMintedAt: minted(160) });
    const r = await go(dir, async () => {
      throw new Error("gh down");
    });
    expect(r.exitCode).toBe(0);
  });
});

describe("publish-only and owner rejection (D-06, D-10)", () => {
  const seedManifest = (dir: string, extra: Record<string, unknown> = {}) => {
    mkdirSync(path.join(dir, "runs", "2026-12-14"), { recursive: true });
    writeFileSync(
      path.join(dir, "runs", "2026-12-14", "manifest.json"),
      JSON.stringify({
        version: 1,
        date: "2026-12-14",
        mode: "live",
        status: "rendered",
        renderRunId: "111",
        topicAttempts: [],
        cleared: true,
        updatedAt: "2026-12-14T06:00:00.000Z",
        ...extra,
      }),
    );
  };
  const readM = (dir: string) => JSON.parse(readFileSync(path.join(dir, "runs", "2026-12-14", "manifest.json"), "utf8"));
  const go = async (dir: string, runStatus: (id: string) => Promise<string | null>, approval: "approved" | "rejected" | null) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const runApproval = vi.fn(async () => approval);
    const r = await preflight(
      { stateDir: dir, date: "2026-12-14", resultPath: path.join(dir, "o.json"), mode: "live", runId: "222" },
      { checkToken: async () => ({ ok: true, channelTitle: "c" }), runStatus: vi.fn(runStatus), runApproval },
    );
    log.mockRestore();
    return { r, runApproval };
  };

  it("completed render, not approved-rejected -> publish-only, publishRunId persisted, render_run_id kept", async () => {
    const dir = mk();
    seedManifest(dir);
    const { r } = await go(dir, async () => "completed", null);
    expect(r).toMatchObject({ exitCode: 0, action: "publish-only" });
    const m = readM(dir);
    expect(m.publishRunId).toBe("222");
    expect(m.renderRunId).toBe("111");
    expect(m.status).toBe("rendered");
  });

  it("lookups use publishRunId ?? renderRunId", async () => {
    const dir = mk();
    seedManifest(dir, { publishRunId: "333" });
    const seen: string[] = [];
    await go(dir, async (id) => (seen.push(id), "in_progress"), null);
    expect(seen).toEqual(["333"]);
  });

  it("owner rejection -> manifest approval-rejected, exit 0, no ledger, skip", async () => {
    const dir = mk();
    seedManifest(dir);
    const { r, runApproval } = await go(dir, async () => "completed", "rejected");
    expect(runApproval).toHaveBeenCalledWith("111");
    expect(r).toMatchObject({ exitCode: 0, action: "skip" });
    expect(readM(dir).status).toBe("approval-rejected");
    expect(JSON.parse(readFileSync(path.join(dir, "o.json"), "utf8"))).toMatchObject({ exitCode: 0, exitName: "ok" });
    expect(existsSync(path.join(dir, "ledger"))).toBe(false);
    expect(existsSync(path.join(dir, "topics.json"))).toBe(false);
  });

  it("waiting run -> skip, no approval lookup, manifest untouched", async () => {
    const dir = mk();
    seedManifest(dir);
    const { r, runApproval } = await go(dir, async () => "waiting", null);
    expect(r.action).toBe("skip");
    expect(runApproval).not.toHaveBeenCalled();
    expect(readM(dir).publishRunId).toBeUndefined();
  });
});
