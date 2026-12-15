import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { redactSecrets } from "../src/dryrun/stages/audio";
import { sendTelegramMessage, sendTelegramVideo, telegramConfig, truncateCaption } from "../src/ops/telegram";

// Built from parts so scripts/secret-scan.sh does not flag the fixture.
const TOKEN = ["12345678", ":", "A".repeat(35)].join("");
const CHAT = "424242";
const env = { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: CHAT } as NodeJS.ProcessEnv;
const BTN = { text: "Review & approve", url: "https://github.com/o/r/actions/runs/1" };
const okRes = () => new Response(JSON.stringify({ ok: true }), { status: 200 });

function tmpVideo(bytes = 20): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tg-"));
  const p = path.join(dir, "video.mp4");
  writeFileSync(p, Buffer.alloc(bytes, 1));
  return p;
}

afterEach(() => vi.restoreAllMocks());

describe("telegram client", () => {
  it("is a silent no-op without config", async () => {
    const f = vi.fn();
    expect(telegramConfig({ env: {} })).toBeNull();
    expect(telegramConfig({ env: { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: "  " } as NodeJS.ProcessEnv })).toBeNull();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await sendTelegramMessage("x", BTN, { env: {}, fetchFn: f as unknown as typeof fetch })).toBe(false);
    expect(await sendTelegramVideo(tmpVideo(), "x", BTN, { env: {}, fetchFn: f as unknown as typeof fetch })).toBe(false);
    expect(f).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("telegram: skipped (TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID not set)");
  });

  it("sendVideo posts multipart with caption, button and video", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const f = vi.fn(async () => okRes());
    expect(await sendTelegramVideo(tmpVideo(), "cap", BTN, { env, fetchFn: f as unknown as typeof fetch })).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/sendVideo")).toBe(true);
    expect(init.method).toBe("POST");
    const form = init.body as FormData;
    expect(form.get("chat_id")).toBe(CHAT);
    expect(form.get("caption")).toBe("cap");
    expect(JSON.parse(form.get("reply_markup") as string)).toEqual({ inline_keyboard: [[{ text: BTN.text, url: BTN.url }]] });
    expect(form.get("supports_streaming")).toBe("true");
    expect(form.get("video")).toBeInstanceOf(Blob);
    expect(form.has("parse_mode")).toBe(false);
  });

  it("falls back to sendMessage for oversize files", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const f = vi.fn(async () => okRes());
    expect(await sendTelegramVideo(tmpVideo(100), "cap", BTN, { env, maxBytes: 10, fetchFn: f as unknown as typeof fetch })).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith("/sendMessage")).toBe(true);
    const body = JSON.parse(init.body as string);
    expect(body.chat_id).toBe(CHAT);
    expect(body.text).toBe("cap");
    expect(body.reply_markup.inline_keyboard[0][0].url).toBe(BTN.url);
    expect(body.parse_mode).toBeUndefined();
  });

  it("falls back on HTTP 400, {ok:false}, rejection and missing file", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const cases: Array<(url: string) => Promise<Response>> = [
      async (u) => (u.endsWith("/sendVideo") ? new Response("{}", { status: 400 }) : okRes()),
      async (u) => (u.endsWith("/sendVideo") ? new Response(JSON.stringify({ ok: false }), { status: 200 }) : okRes()),
      async (u) => {
        if (u.endsWith("/sendVideo")) throw new Error("boom");
        return okRes();
      },
    ];
    for (const impl of cases) {
      const f = vi.fn(impl);
      expect(await sendTelegramVideo(tmpVideo(), "cap", BTN, { env, fetchFn: f as unknown as typeof fetch })).toBe(true);
      expect((f.mock.calls.at(-1) as unknown as [string])[0].endsWith("/sendMessage")).toBe(true);
    }
    const f = vi.fn(async () => okRes());
    expect(await sendTelegramVideo("/nonexistent/video.mp4", "cap", BTN, { env, fetchFn: f as unknown as typeof fetch })).toBe(true);
    expect((f.mock.calls[0] as unknown as [string])[0].endsWith("/sendMessage")).toBe(true);
  });

  it("never throws when every call fails", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const rej = vi.fn(async () => {
      throw new Error("down");
    });
    expect(await sendTelegramVideo(tmpVideo(), "c", BTN, { env, sleepMs: 0, fetchFn: rej as unknown as typeof fetch })).toBe(false);
    const five = vi.fn(async () => new Response("{}", { status: 500 }));
    expect(await sendTelegramMessage("c", BTN, { env, sleepMs: 0, fetchFn: five as unknown as typeof fetch })).toBe(false);
  });

  it("truncates captions and messages", async () => {
    expect(truncateCaption("a".repeat(2000), 1024)).toHaveLength(1024);
    expect(truncateCaption("a".repeat(2000), 1024).endsWith("…")).toBe(true);
    vi.spyOn(console, "log").mockImplementation(() => {});
    const f = vi.fn(async () => okRes());
    await sendTelegramVideo(tmpVideo(), "a".repeat(2000), undefined, { env, fetchFn: f as unknown as typeof fetch });
    expect(((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as FormData).get("caption")).toHaveLength(1024);
    const g = vi.fn(async () => okRes());
    await sendTelegramMessage("b".repeat(5000), undefined, { env, fetchFn: g as unknown as typeof fetch });
    expect(JSON.parse((g.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).text).toHaveLength(4096);
  });

  it("omits the keyboard for a non-https url", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const f = vi.fn(async () => okRes());
    await sendTelegramMessage("x", { text: "t", url: "(run URL unavailable)" }, { env, fetchFn: f as unknown as typeof fetch });
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).reply_markup).toBeUndefined();
  });

  it("never logs the token or the endpoint", async () => {
    const lines: string[] = [];
    const cap = (...a: unknown[]) => void lines.push(a.map(String).join(" "));
    vi.spyOn(console, "log").mockImplementation(cap);
    vi.spyOn(console, "warn").mockImplementation(cap);
    vi.spyOn(console, "error").mockImplementation(cap);
    const f = vi.fn(async (u: string) => {
      throw new Error(`failed ${u}`);
    });
    await sendTelegramVideo(tmpVideo(), "c", BTN, { env, sleepMs: 0, fetchFn: f as unknown as typeof fetch });
    await sendTelegramMessage("c", BTN, { env, sleepMs: 0, fetchFn: f as unknown as typeof fetch });
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l).not.toContain(TOKEN);
      expect(l).not.toContain("api.telegram.org/bot");
    }
  });

  it("redactSecrets covers TELEGRAM_BOT_TOKEN", () => {
    expect(redactSecrets("x " + TOKEN, { TELEGRAM_BOT_TOKEN: TOKEN } as NodeJS.ProcessEnv)).toBe("x ***");
  });
});
