import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { StatePushError, STATE_PATH_ALLOWLIST, withState } from "../src/stateBranch";
import type { GitRunner } from "../src/stateBranch";
import { readOpsState, writeOpsState } from "../src/opsState";

const GIT = process.env.GIT_BIN ?? "git";
const g = (cwd: string, ...args: string[]): string =>
  execFileSync(GIT, ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8" });

let remote: string;
let a: string;
let b: string;
const noSleep = async (): Promise<void> => {};

function show(file: string): string | null {
  try {
    return g(remote, "show", `state:${file}`);
  } catch {
    return null;
  }
}

beforeEach(() => {
  const base = mkdtempSync(path.join(os.tmpdir(), "pe-statebranch-"));
  remote = path.join(base, "remote.git");
  execFileSync(GIT, ["init", "--bare", "-q", "-b", "state", remote]);
  const seed = path.join(base, "seed");
  mkdirSync(seed);
  g(seed, "init", "-q", "-b", "state");
  writeFileSync(path.join(seed, "topics.json"), "{}\n");
  writeFileSync(path.join(seed, "ops.json"), "{}\n");
  g(seed, "add", "-A");
  g(seed, "commit", "-q", "-m", "seed");
  g(seed, "remote", "add", "origin", remote);
  g(seed, "push", "-q", "origin", "state");
  a = path.join(base, "a");
  b = path.join(base, "b");
  for (const dir of [a, b]) {
    execFileSync(GIT, ["clone", "-q", "-b", "state", remote, dir]);
  }
});

const write = (dir: string, rel: string, content: string): void => {
  mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  writeFileSync(path.join(dir, rel), content);
};

describe("withState", () => {
  it("commits and pushes a new file", async () => {
    const res = await withState(a, "state: manifest", async (d) => write(d, "runs/2026-12-14/manifest.json", "{}\n"), {
      sleep: noSleep,
    });
    expect(res).toEqual({ committed: true, attempts: 1 });
    expect(show("runs/2026-12-14/manifest.json")).toBe("{}\n");
  });

  it("re-applies the mutation after losing a race, with no lost update", async () => {
    let first = true;
    const res = await withState(
      a,
      "state: manifest",
      async (d) => {
        if (first) {
          first = false;
          await withState(b, "state: ledger", async (d2) => write(d2, "ledger/2026-12-14.json", "[]\n"), {
            sleep: noSleep,
          });
        }
        write(d, "runs/2026-12-14/manifest.json", "{}\n");
      },
      { sleep: noSleep },
    );
    expect(res).toEqual({ committed: true, attempts: 2 });
    expect(show("runs/2026-12-14/manifest.json")).toBe("{}\n");
    expect(show("ledger/2026-12-14.json")).toBe("[]\n");
  });

  it("reports committed false when the mutation changes nothing", async () => {
    const before = g(remote, "rev-parse", "state");
    const res = await withState(a, "noop", async () => {}, { sleep: noSleep });
    expect(res).toEqual({ committed: false, attempts: 1 });
    expect(g(remote, "rev-parse", "state")).toBe(before);
  });

  it("refuses a non-allowlisted path", async () => {
    const before = g(remote, "rev-parse", "state");
    const p = withState(a, "bad", async (d) => write(d, "video.mp4", "x"), { sleep: noSleep });
    await expect(p).rejects.toThrow(StatePushError);
    await expect(
      withState(a, "bad", async (d) => write(d, "video.mp4", "x"), { sleep: noSleep }),
    ).rejects.toThrow(/not allowlisted/);
    expect(g(remote, "rev-parse", "state")).toBe(before);
  });

  it("refuses staged content containing a secret value without echoing it", async () => {
    const before = g(remote, "rev-parse", "state");
    const secret = "s3cr3t-value-123";
    let msg = "";
    try {
      await withState(a, "leak", async (d) => write(d, "runs/2026-12-14/manifest.json", `{"x":"${secret}"}`), {
        sleep: noSleep,
        secretValues: [secret],
      });
    } catch (e) {
      expect(e).toBeInstanceOf(StatePushError);
      msg = (e as Error).message;
    }
    expect(msg).toMatch(/secret/);
    expect(msg).not.toContain(secret);
    expect(g(remote, "rev-parse", "state")).toBe(before);
  });

  it("gives up after 5 attempts, sleeps 4 times and never force-pushes", async () => {
    const calls: string[][] = [];
    const git: GitRunner = async (args, cwd) => {
      calls.push(args);
      if (args.includes("push")) return { stdout: "", code: 1 };
      return {
        stdout: await Promise.resolve(
          (() => {
            try {
              return execFileSync(GIT, args, { cwd, encoding: "utf8" });
            } catch {
              return "";
            }
          })(),
        ),
        code: 0,
      };
    };
    let sleeps = 0;
    await expect(
      withState(a, "m", async (d) => write(d, "ledger/2026-12-14.json", "[]\n"), {
        git,
        sleep: async () => {
          sleeps++;
        },
      }),
    ).rejects.toThrow(/5 attempts/);
    expect(calls.filter((c) => c.includes("push"))).toHaveLength(5);
    expect(sleeps).toBe(4);
    for (const c of calls) {
      expect(c).not.toContain("--force");
      expect(c).not.toContain("-f");
    }
  });
});

describe("STATE_PATH_ALLOWLIST", () => {
  const ok = (p: string): boolean => STATE_PATH_ALLOWLIST.some((r) => r.test(p));
  it("matches only the documented paths", () => {
    for (const p of [
      "topics.json", "history.json", "ops.json", ".gitignore", "README.md", "runs/.gitkeep", "ledger/.gitkeep",
      "runs/2026-12-14/manifest.json", "ledger/2026-12-14.json",
    ]) expect(ok(p), p).toBe(true);
    for (const p of ["video.mp4", "runs/x/manifest.json", "runs/2026-12-14/video.mp4", "../ops.json", "a/topics.json"]) {
      expect(ok(p), p).toBe(false);
    }
  });
});

describe("ops state", () => {
  it("round-trips and returns null when absent", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "pe-ops-"));
    expect(await readOpsState(dir)).toBeNull();
    const s = { version: 1 as const, tokenMintedAt: "2026-12-02T12:28:00.000Z" };
    await writeOpsState(dir, s);
    expect(existsSync(path.join(dir, "ops.json"))).toBe(true);
    expect(await readOpsState(dir)).toEqual(s);
    expect(JSON.parse(readFileSync(path.join(dir, "ops.json"), "utf8"))).toEqual(s);
  });
});
