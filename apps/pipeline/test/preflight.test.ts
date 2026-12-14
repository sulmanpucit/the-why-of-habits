import { mkdtempSync, readFileSync } from "node:fs";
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
    const SECRET = "ya29.FAKE-SECRET-TOKEN-123456";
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
