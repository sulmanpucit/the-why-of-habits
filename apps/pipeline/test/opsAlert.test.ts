import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dispatch } from "../src/commands/ops-alert";
import { pingHc } from "../src/ops/healthchecks";
import { buildIssueBody, closeIssues, openOnce, upsertIssue } from "../src/ops/issues";
import type { GhRunner } from "../src/ops/issues";

// Built from parts so scripts/secret-scan.sh does not flag the fixture.
const HC = ["https://", "hc-", "ping.com/", "abcd1234-fake"].join("");

function fakeGh(openNumbers: number[] = []) {
  const calls: string[][] = [];
  const bodies: string[] = [];
  const gh: GhRunner = async (args) => {
    calls.push(args);
    const bf = args.indexOf("--body-file");
    if (bf >= 0) bodies.push(readFileSync(args[bf + 1], "utf8"));
    if (args[0] === "issue" && args[1] === "list") {
      return { stdout: JSON.stringify(openNumbers.map((number) => ({ number }))), code: 0 };
    }
    if (args[0] === "issue" && args[1] === "create") return { stdout: "https://github.com/o/r/issues/42\n", code: 0 };
    return { stdout: "", code: 0 };
  };
  return { gh, calls, bodies };
}

const verbs = (calls: string[][]) => calls.map((c) => c.slice(0, 2).join(" "));

afterEach(() => vi.restoreAllMocks());

describe("issues", () => {
  it("creates when none open (label ensured, body via file)", async () => {
    const f = fakeGh();
    const r = await upsertIssue(f.gh, { label: "pipeline-failure", title: "T", body: "B" });
    expect(r).toEqual({ action: "created", number: 42 });
    expect(verbs(f.calls)).toContain("label create");
    const create = f.calls.find((c) => c[0] === "issue" && c[1] === "create")!;
    expect(create).toContain("--body-file");
    expect(create).not.toContain("B");
  });

  it("comments when one is open and never creates", async () => {
    const f = fakeGh([7]);
    const r = await upsertIssue(f.gh, { label: "pipeline-failure", title: "T", body: "B" });
    expect(r).toEqual({ action: "commented", number: 7 });
    expect(f.calls.some((c) => c[0] === "issue" && c[1] === "comment" && c[2] === "7")).toBe(true);
    expect(f.calls.some((c) => c[1] === "create")).toBe(false);
  });

  it("openOnce is silent when one exists", async () => {
    const f = fakeGh([3]);
    const r = await openOnce(f.gh, { label: "low-backlog", title: "T", body: "B" });
    expect(r).toEqual({ action: "exists", number: 3 });
    expect(verbs(f.calls)).toEqual(["issue list"]);
  });

  it("closeIssues closes all with a comment", async () => {
    const f = fakeGh([4, 5]);
    expect(await closeIssues(f.gh, "pipeline-failure", "done")).toEqual([4, 5]);
    expect(f.calls.filter((c) => c[1] === "close")).toHaveLength(2);
    expect(f.bodies).toEqual(["done", "done"]);
  });

  it("buildIssueBody has run url, exit and redacts the ping url, <= 1500", () => {
    vi.stubEnv("HC_PING_URL", HC);
    vi.stubEnv("GITHUB_SERVER_URL", "https://github.com");
    vi.stubEnv("GITHUB_REPOSITORY", "o/r");
    vi.stubEnv("GITHUB_RUN_ID", "99");
    const body = buildIssueBody({
      kind: "pipeline-failure",
      job: "render",
      date: "2026-12-14",
      exitCode: 13,
      exitName: "boom",
      slug: "s",
      reason: `leaked ${HC} ${"x".repeat(2000)}`,
      runUrl: "https://github.com/o/r/actions/runs/99",
    });
    vi.unstubAllEnvs();
    expect(body).toContain("https://github.com/o/r/actions/runs/99");
    expect(body).toContain("boom (13)");
    expect(body).toContain("2026-12-14");
    expect(body).toContain("render");
    expect(body).toContain("Slug: s");
    expect(body).toContain("***");
    expect(body).not.toContain(HC);
    expect(body.length).toBeLessThanOrEqual(1500);
  });
});

describe("pingHc", () => {
  it("empty url -> false, no fetch", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const fetchFn = vi.fn();
    expect(await pingHc("success", { url: "", fetchFn: fetchFn as never })).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("success GETs url, fail GETs url/fail, url never logged", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchFn = vi.fn(async () => new Response("OK", { status: 200 }));
    expect(await pingHc("success", { url: HC, fetchFn: fetchFn as never })).toBe(true);
    expect(await pingHc("fail", { url: HC, fetchFn: fetchFn as never, body: "render boom" })).toBe(true);
    expect(fetchFn.mock.calls[0][0]).toBe(HC);
    expect(fetchFn.mock.calls[1][0]).toBe(`${HC}/fail`);
    expect(JSON.stringify([...log.mock.calls, ...warn.mock.calls])).not.toContain("abcd1234");
  });

  it("3 rejections -> false without throwing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchFn = vi.fn(async () => {
      throw new Error(`down ${HC}`);
    });
    expect(await pingHc("fail", { url: HC, fetchFn: fetchFn as never, sleepMs: 0 })).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("abcd1234");
  });
});

describe("ops-alert dispatch", () => {
  const env = { HC_PING_URL: HC, GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "o/r", GITHUB_RUN_ID: "5" };
  const quiet = () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  };

  it("exit 16 -> token-dead issue with re-mint steps and HC fail", async () => {
    quiet();
    const dir = mkdtempSync(path.join(os.tmpdir(), "oa-"));
    const file = path.join(dir, "r.json");
    writeFileSync(file, JSON.stringify({ job: "preflight", date: "2026-12-14", exitCode: 16, exitName: "tokenDead", reason: "invalid_grant" }));
    const f = fakeGh();
    const fetchFn = vi.fn(async () => new Response("OK"));
    await dispatch(["failure", "--job", "preflight", "--result", file], { gh: f.gh, fetchFn: fetchFn as never, env, sleepMs: 0 });
    const create = f.calls.find((c) => c[0] === "issue" && c[1] === "create")!;
    expect(create).toContain("token-dead");
    expect(create).toContain("YouTube token dead: re-mint needed");
    const body = f.bodies[0];
    for (const s of ["yt-oauth-bootstrap", "YT_REFRESH_TOKEN", "YT_CLIENT_ID", "YT_CLIENT_SECRET", "tokenMintedAt"]) expect(body).toContain(s);
    expect(fetchFn.mock.calls[0][0]).toBe(`${HC}/fail`);
  });

  it("missing result file -> unknown exit, still upserts and pings", async () => {
    quiet();
    const f = fakeGh();
    const fetchFn = vi.fn(async () => new Response("OK"));
    await dispatch(["failure", "--job", "render", "--result", "/nonexistent/x.json"], { gh: f.gh, fetchFn: fetchFn as never, env, sleepMs: 0 });
    expect(f.bodies[0]).toContain("unknown");
    expect(f.bodies[0]).toContain("job ended before writing a result");
    expect(f.calls.find((c) => c[0] === "issue" && c[1] === "create")).toContain("pipeline-failure");
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("gh failing never throws and exit code stays 0", async () => {
    quiet();
    const gh: GhRunner = async () => ({ stdout: "", code: 1 });
    const fetchFn = vi.fn(async () => new Response("OK"));
    process.exitCode = 0;
    await expect(dispatch(["failure", "--job", "render"], { gh, fetchFn: fetchFn as never, env, sleepMs: 0 })).resolves.toBeUndefined();
    expect(process.exitCode).toBe(0);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("invalid job does not throw", async () => {
    quiet();
    const f = fakeGh();
    await expect(dispatch(["failure", "--job", "bogus"], { gh: f.gh, env })).resolves.toBeUndefined();
    expect(f.calls).toHaveLength(0);
  });

  it("low-backlog 9 opens once, 14 closes", async () => {
    quiet();
    const a = fakeGh();
    await dispatch(["low-backlog", "--count", "9"], { gh: a.gh, env });
    expect(a.calls.find((c) => c[0] === "issue" && c[1] === "create")).toContain("low-backlog");
    const b = fakeGh([8]);
    await dispatch(["low-backlog", "--count", "14"], { gh: b.gh, env });
    expect(b.calls.some((c) => c[1] === "close" && c[2] === "8")).toBe(true);
  });

  it("resolve closes failure and token-dead issues", async () => {
    quiet();
    const f = fakeGh([2]);
    await dispatch(["resolve"], { gh: f.gh, env });
    const lists = f.calls.filter((c) => c[1] === "list").map((c) => c[c.indexOf("--label") + 1]);
    expect(lists).toEqual(["pipeline-failure", "token-dead"]);
    expect(f.bodies[0]).toContain("Resolved by successful run https://github.com/o/r/actions/runs/5");
  });

  it("ping-success pings the base url", async () => {
    quiet();
    const fetchFn = vi.fn(async () => new Response("OK"));
    await dispatch(["ping-success"], { gh: fakeGh().gh, fetchFn: fetchFn as never, env });
    expect(fetchFn.mock.calls[0][0]).toBe(HC);
  });
});
