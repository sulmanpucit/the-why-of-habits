import { readFile } from "node:fs/promises";
import path from "node:path";
import { UploadMetadataSchema } from "@pe/core";
import { findLedgerBySlotDate } from "@pe/state";
import { parseArgs } from "../args";
import { redactSecrets } from "../dryrun/stages/audio";
import { runUrlFromEnv } from "../ops/issues";
import { sendTelegramMessage, sendTelegramVideo } from "../ops/telegram";
import type { TelegramButton, TelegramOpts } from "../ops/telegram";

const USAGE = "Usage: pipeline ops-notify rendered --dir <dir> --date <d> [--mode live|dry] [--gate on|off] [--slug s] | published --date <d> [--state-dir data]";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export interface NotifyDeps {
  fetchFn?: typeof fetch;
  env?: NodeJS.ProcessEnv;
  sleepMs?: number;
}

export function renderedCaption(i: { title: string; slug?: string; date: string; mode: "live" | "dry"; gate: "on" | "off"; runUrl?: string }): string {
  const modeLine =
    i.mode === "dry"
      ? "DRY: nothing will publish"
      : i.gate === "on"
        ? "LIVE: releases 23:00 UTC after approval"
        : "LIVE: releases at the 23:00 UTC slot (no review gate)";
  const lines = [i.title];
  if (i.slug) lines.push(`Topic: ${i.slug}`);
  lines.push(`Date: ${i.date}`, modeLine);
  if (i.runUrl) lines.push(`Run: ${i.runUrl}`);
  return lines.join("\n");
}

export function reviewButton(mode: "live" | "dry", gate: "on" | "off", url: string): TelegramButton {
  return mode === "live" && gate === "on" ? { text: "Review & approve", url } : { text: "View run", url };
}

function errText(e: unknown): string {
  return redactSecrets(e instanceof Error ? e.message : String(e));
}

async function rendered(a: Record<string, string>, deps: NotifyDeps): Promise<void> {
  const env = deps.env ?? process.env;
  const dir = a.dir;
  if (!dir) throw new Error("--dir is required");
  if (!DATE_RE.test(a.date ?? "")) throw new Error("--date must be YYYY-MM-DD");
  const mode = a.mode === "live" ? "live" : "dry";
  const gate = a.gate === "on" ? "on" : "off";
  const slug = a.slug && /^[a-z0-9-]+$/.test(a.slug) ? a.slug : undefined;
  let title = slug ?? "(untitled)";
  try {
    title = UploadMetadataSchema.parse(JSON.parse(await readFile(path.join(dir, "metadata.json"), "utf8"))).title;
  } catch {
    // keep the fallback title
  }
  const runUrl = runUrlFromEnv(env);
  const caption = renderedCaption({ title, slug, date: a.date, mode, gate, runUrl });
  const opts: TelegramOpts = { env, fetchFn: deps.fetchFn, sleepMs: deps.sleepMs };
  await sendTelegramVideo(path.join(dir, "video.mp4"), caption, reviewButton(mode, gate, runUrl), opts);
}

async function published(a: Record<string, string>, deps: NotifyDeps): Promise<void> {
  const env = deps.env ?? process.env;
  if (!DATE_RE.test(a.date ?? "")) throw new Error("--date must be YYYY-MM-DD");
  const entry = await findLedgerBySlotDate(a["state-dir"] ?? "data", a.date);
  if (!entry || !entry.videoId || !VIDEO_ID_RE.test(entry.videoId)) {
    console.log("ops-notify published: no valid video id in the ledger, nothing sent");
    return;
  }
  const url = `https://youtube.com/shorts/${entry.videoId}`;
  const text = `Now public on YouTube: ${entry.slug} (${a.date})\n${url}`;
  await sendTelegramMessage(text, { text: "Open Short", url }, { env, fetchFn: deps.fetchFn, sleepMs: deps.sleepMs });
}

export async function dispatch(args: string[], deps: NotifyDeps = {}): Promise<void> {
  const sub = args[0];
  try {
    const a = parseArgs(args.slice(1));
    if (sub === "rendered") await rendered(a, deps);
    else if (sub === "published") await published(a, deps);
    else console.error(`ops-notify: unknown subcommand\n${USAGE}`);
  } catch (e) {
    console.error(`ops-notify ${sub ?? ""}: ${errText(e)}`);
  }
}

/** Notification failure must never fail the pipeline: the exit code is always 0. */
export async function run(args: string[]): Promise<void> {
  await dispatch(args, {});
}
