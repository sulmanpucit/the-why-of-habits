import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeLedger } from "@pe/state";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dispatch as alertDispatch } from "../src/commands/ops-alert";
import { dispatch, renderedCaption, reviewButton } from "../src/commands/ops-notify";
import type { GhRunner } from "../src/ops/issues";

// Built from parts so scripts/secret-scan.sh does not flag the fixture.
const TOKEN = ["12345678", ":", "B".repeat(35)].join("");
const env = {
  TELEGRAM_BOT_TOKEN: TOKEN,
  TELEGRAM_CHAT_ID: "777",
  GITHUB_SERVER_URL: "https://github.com",
  GITHUB_REPOSITORY: "o/r",
  GITHUB_RUN_ID: "123",
} as NodeJS.ProcessEnv;
const okRes = () => new Response(JSON.stringify({ ok: true }), { status: 200 });
const tmp = () => mkdtempSync(path.join(os.tmpdir(), "notify-"));

afterEach(() => vi.restoreAllMocks());

function quiet() {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("renderedCaption / reviewButton", () => {
  it("covers the three mode lines", () => {
    const base = { title: "Why X?", slug: "why-x", date: "2026-12-15" };
    const live = renderedCaption({ ...base, mode: "live", gate: "on" });
    expect(live).toContain("Why X?");
    expect(live).toContain("why-x");
    expect(live).toContain("2026-12-15");
    expect(live).toContain("LIVE: releases 23:00 UTC after approval");
    expect(renderedCaption({ ...base, mode: "live", gate: "off" })).toContain("LIVE: releases at the 23:00 UTC slot (no review gate)");
    expect(renderedCaption({ ...base, mode: "dry", gate: "on" })).toContain("DRY: nothing will publish");
    expect(live.length).toBeLessThanOrEqual(1024);
  });

  it("picks the button", () => {
    expect(reviewButton("live", "on", "https://x")).toEqual({ text: "Review & approve", url: "https://x" });
    expect(reviewButton("live", "off", "https://x").text).toBe("View run");
    expect(reviewButton("dry", "on", "https://x").text).toBe("View run");
  });
});

describe("ops-notify rendered", () => {
  it("sends the video with title caption and run button", async () => {
    quiet();
    const dir = tmp();
    writeFileSync(path.join(dir, "metadata.json"), JSON.stringify({ title: "Why do we X?", description: "d", hashtags: [] }));
    writeFileSync(path.join(dir, "video.mp4"), Buffer.alloc(16, 1));
    const f = vi.fn(async () => okRes());
    await dispatch(["rendered", "--dir", dir, "--date", "2026-12-15", "--mode", "live", "--gate", "on", "--slug", "why-x"], { env, fetchFn: f as unknown as typeof fetch });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/sendVideo")).toBe(true);
    const form = init.body as FormData;
    expect(form.get("caption")).toContain("Why do we X?");
    expect(JSON.parse(form.get("reply_markup") as string).inline_keyboard[0][0].url).toBe("https://github.com/o/r/actions/runs/123");
  });

  it("still sends with missing metadata (slug title)", async () => {
    quiet();
    const dir = tmp();
    writeFileSync(path.join(dir, "video.mp4"), Buffer.alloc(16, 1));
    const f = vi.fn(async () => okRes());
    await dispatch(["rendered", "--dir", dir, "--date", "2026-12-15", "--slug", "why-x"], { env, fetchFn: f as unknown as typeof fetch });
    expect(f).toHaveBeenCalledTimes(1);
    expect(((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as FormData).get("caption")).toContain("why-x");
  });

  it("makes no fetch calls without TELEGRAM_* and never throws on bad input", async () => {
    quiet();
    const f = vi.fn(async () => okRes());
    const bare = { GITHUB_RUN_ID: "1" } as NodeJS.ProcessEnv;
    await dispatch(["rendered", "--dir", "/nonexistent", "--date", "2026-12-15"], { env: bare, fetchFn: f as unknown as typeof fetch });
    await dispatch(["published", "--date", "2026-12-15", "--state-dir", tmp()], { env: bare, fetchFn: f as unknown as typeof fetch });
    await dispatch(["bogus"], { env, fetchFn: f as unknown as typeof fetch });
    await dispatch(["rendered", "--date"], { env, fetchFn: f as unknown as typeof fetch });
    await dispatch(["rendered", "--dir", "x", "--date", "nope"], { env, fetchFn: f as unknown as typeof fetch });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("ops-notify published", () => {
  async function seed(videoId: string | undefined) {
    const stateDir = tmp();
    await writeLedger(stateDir, {
      version: 1,
      date: "2026-12-15",
      slug: "why-x",
      tag: "pe-2026-12-15",
      slot: "2026-12-15T23:00:00.000Z",
      state: "verified-public",
      attempts: [],
      ...(videoId ? { videoId } : {}),
    });
    return stateDir;
  }

  it("sends the Shorts link", async () => {
    quiet();
    const stateDir = await seed("abcDEF12345");
    const f = vi.fn(async () => okRes());
    await dispatch(["published", "--date", "2026-12-15", "--state-dir", stateDir], { env, fetchFn: f as unknown as typeof fetch });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/sendMessage")).toBe(true);
    expect(JSON.parse(init.body as string).text).toContain("https://youtube.com/shorts/abcDEF12345");
  });

  it("sends nothing for an invalid id or no entry", async () => {
    quiet();
    const f = vi.fn(async () => okRes());
    await dispatch(["published", "--date", "2026-12-15", "--state-dir", await seed("bad id!")], { env, fetchFn: f as unknown as typeof fetch });
    await dispatch(["published", "--date", "2026-12-15", "--state-dir", tmp()], { env, fetchFn: f as unknown as typeof fetch });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("ops-alert telegram hook", () => {
  const gh: GhRunner = async (args) => {
    if (args[0] === "issue" && args[1] === "list") return { stdout: "[]", code: 0 };
    if (args[0] === "issue" && args[1] === "create") return { stdout: "https://github.com/o/r/issues/9\n", code: 0 };
    return { stdout: "", code: 0 };
  };

  it("sends one alert message on failure", async () => {
    quiet();
    const file = path.join(tmp(), "result.json");
    writeFileSync(file, JSON.stringify({ job: "render", date: "2026-12-15", exitCode: 1, exitName: "exhausted", reason: "no topic cleared" }));
    const f = vi.fn(async () => okRes());
    await alertDispatch(["failure", "--job", "render", "--result", file], { gh, env, fetchFn: f as unknown as typeof fetch, sleepMs: 0 });
    const tg = f.mock.calls.filter((c) => String((c as unknown as [string])[0]).includes("api.telegram.org"));
    expect(tg).toHaveLength(1);
    const text = JSON.parse((tg[0] as unknown as [string, RequestInit])[1].body as string).text as string;
    for (const part of ["render", "exhausted", "2026-12-15", "no topic cleared"]) expect(text).toContain(part);
    expect(JSON.parse((tg[0] as unknown as [string, RequestInit])[1].body as string).reply_markup.inline_keyboard[0][0].url).toBe(
      "https://github.com/o/r/actions/runs/123",
    );
  });
});
