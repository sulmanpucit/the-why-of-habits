import { openAsBlob } from "node:fs";
import { stat } from "node:fs/promises";
import { redactSecrets } from "../dryrun/stages/audio";

export const TELEGRAM_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const CAPTION_LIMIT = 1024;
export const MESSAGE_LIMIT = 4096;

export interface TelegramButton {
  text: string;
  url: string;
}

export interface TelegramOpts {
  token?: string;
  chatId?: string;
  env?: NodeJS.ProcessEnv;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  videoTimeoutMs?: number;
  attempts?: number;
  sleepMs?: number;
  maxBytes?: number;
}

export function truncateCaption(text: string, limit: number): string {
  return text.length > limit ? text.slice(0, limit - 1) + "…" : text;
}

export function telegramConfig(opts: TelegramOpts = {}): { token: string; chatId: string } | null {
  const env = opts.env ?? process.env;
  const token = (opts.token ?? env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const chatId = (opts.chatId ?? env.TELEGRAM_CHAT_ID ?? "").trim();
  if (!token || !chatId) return null;
  return { token, chatId };
}

/** The URL embeds the bot token: it is never passed to any log call. */
function endpoint(token: string, method: string): string {
  return `https://api.telegram.org/bot${token}/${method}`;
}

function replyMarkup(button: TelegramButton | undefined): string | undefined {
  if (!button || !button.url.startsWith("https://")) return undefined;
  return JSON.stringify({ inline_keyboard: [[{ text: button.text, url: button.url }]] });
}

function safe(msg: string, token: string): string {
  return redactSecrets(msg).replaceAll(token, "***");
}

async function isOk(res: Response): Promise<boolean> {
  if (!res.ok) return false;
  try {
    const j = (await res.json()) as { ok?: unknown };
    return j.ok === true;
  } catch {
    return false;
  }
}

async function postMessage(cfg: { token: string; chatId: string }, text: string, button: TelegramButton | undefined, opts: TelegramOpts): Promise<boolean> {
  const fetchFn = opts.fetchFn ?? fetch;
  const attempts = opts.attempts ?? 2;
  const rm = replyMarkup(button);
  const body = JSON.stringify({
    chat_id: cfg.chatId,
    text: truncateCaption(text, MESSAGE_LIMIT),
    ...(rm ? { reply_markup: JSON.parse(rm) as unknown } : {}),
  });
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetchFn(endpoint(cfg.token, "sendMessage"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 15000),
      });
      if (await isOk(res)) {
        console.log("telegram: message sent");
        return true;
      }
      console.warn(`telegram: sendMessage attempt ${i} got HTTP ${res.status}`);
    } catch {
      console.warn(`telegram: sendMessage attempt ${i} failed`);
    }
    if (i < attempts) await new Promise((r) => setTimeout(r, opts.sleepMs ?? 2000));
  }
  return false;
}

export async function sendTelegramMessage(text: string, button: TelegramButton | undefined, opts: TelegramOpts = {}): Promise<boolean> {
  try {
    const cfg = telegramConfig(opts);
    if (!cfg) {
      console.log("telegram: skipped (TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID not set)");
      return false;
    }
    return await postMessage(cfg, text, button, opts);
  } catch {
    return false;
  }
}

export async function sendTelegramVideo(videoPath: string, caption: string, button: TelegramButton | undefined, opts: TelegramOpts = {}): Promise<boolean> {
  try {
    const cfg = telegramConfig(opts);
    if (!cfg) {
      console.log("telegram: skipped (TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID not set)");
      return false;
    }
    const fallback = () => postMessage(cfg, caption, button, opts);
    let size: number;
    try {
      size = (await stat(videoPath)).size;
    } catch {
      console.warn("telegram: video not readable, sending text instead");
      return await fallback();
    }
    if (size > (opts.maxBytes ?? TELEGRAM_VIDEO_MAX_BYTES)) {
      console.warn(`telegram: video is ${Math.round(size / 1048576)} MB (> 50 MB limit), sending text instead`);
      return await fallback();
    }
    try {
      const fetchFn = opts.fetchFn ?? fetch;
      const form = new FormData();
      form.append("chat_id", cfg.chatId);
      form.append("caption", truncateCaption(caption, CAPTION_LIMIT));
      const rm = replyMarkup(button);
      if (rm) form.append("reply_markup", rm);
      form.append("supports_streaming", "true");
      form.append("video", await openAsBlob(videoPath, { type: "video/mp4" }), "video.mp4");
      const res = await fetchFn(endpoint(cfg.token, "sendVideo"), {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(opts.videoTimeoutMs ?? 120000),
      });
      if (await isOk(res)) {
        console.log("telegram: video sent");
        return true;
      }
      console.warn(safe(`telegram: sendVideo failed (HTTP ${res.status}), sending text instead`, cfg.token));
    } catch {
      console.warn("telegram: sendVideo failed (network error), sending text instead");
    }
    return await fallback();
  } catch {
    return false;
  }
}
