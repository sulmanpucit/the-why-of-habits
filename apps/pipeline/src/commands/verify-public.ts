import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { LedgerEntrySchema, OpsResultSchema } from "@pe/core";
import { createYouTubeClient, oembedStatus } from "@pe/publishers";
import { StatePushError, findLedgerBySlotDate, readManifest, writeLedger, writeManifest } from "@pe/state";
import { parseArgs } from "../args";
import { redactSecrets } from "../dryrun/stages/audio";
import { EXIT_CODES, EXIT_NAMES } from "../dryrun/types";
import { appendSummary, setOutput } from "../ops/ghOutput";
import { makePersist } from "../ops/persist";
import type { Persist } from "../ops/persist";

// PUB-01 / D-04: confirm the scheduled release is public. Requires API privacyStatus === public AND oEmbed 200.
// Never pings healthchecks success (D-16) and never uses the anonymous watch-URL probe.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const USAGE =
  "Usage: verify-public [--date YYYY-MM-DD] [--state-dir data] [--state-push] [--poll-ms 60000] [--timeout-ms 1200000] [--result out/ops/verify.json]";

type YtLike = {
  videos: {
    list: (p: { part: string[]; id: string[] }) => Promise<{
      data: { items?: Array<{ status?: { privacyStatus?: string | null } | null }> | null };
    }>;
  };
};

export interface VerifyOptions {
  slotDate: string;
  stateDir: string;
  resultPath: string;
  pollMs: number;
  timeoutMs: number;
}

export interface VerifyDeps {
  yt: YtLike;
  fetchFn?: (url: string) => Promise<{ status: number }>;
  persist: Persist;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
}

export type VerifyOutcome = "no-video" | "already-verified" | "verified" | "not-public" | "not-found";

export async function runVerify(
  opts: VerifyOptions,
  deps: VerifyDeps,
): Promise<{ exitCode: number; outcome: VerifyOutcome }> {
  if (!DATE_RE.test(opts.slotDate) || Number.isNaN(Date.parse(opts.slotDate))) throw new Error(`invalid date: ${opts.slotDate}`);
  const { yt, persist, sleep, now } = deps;
  let slug: string | undefined;
  let reason: string | undefined;
  let outcome: VerifyOutcome = "no-video";
  let exitCode = 0;

  const entry = await findLedgerBySlotDate(opts.stateDir, opts.slotDate);
  if (entry && (entry.state === "scheduled" || entry.state === "verified-public")) {
    slug = entry.slug;
    if (entry.state === "verified-public") {
      outcome = "already-verified";
    } else if (!entry.videoId) {
      outcome = "not-found";
      exitCode = EXIT_CODES.verifyFailed;
      reason = "ledger entry has no videoId";
    } else {
      const videoId = entry.videoId;
      const started = now().getTime();
      let privacy: string | undefined;
      let oembed = 0;
      let missing = false;
      let ok = false;
      for (;;) {
        const res = await yt.videos.list({ part: ["status"], id: [videoId] });
        const item = res.data.items?.[0];
        if (!item) {
          missing = true;
          break;
        }
        privacy = item.status?.privacyStatus ?? undefined;
        oembed = await oembedStatus(videoId, deps.fetchFn);
        const privacyStatus = privacy;
        if (privacyStatus === "public" && oembed === 200) {
          ok = true;
          break;
        }
        if (now().getTime() - started + opts.pollMs > opts.timeoutMs) break;
        await sleep(opts.pollMs);
      }
      try {
        if (ok) {
          await persist(`state: verified public ${opts.slotDate}`, async (dir) => {
            await writeLedger(
              dir,
              LedgerEntrySchema.parse({
                ...entry,
                state: "verified-public",
                verifiedAt: now().toISOString(),
                privacyStatus: "public",
                oembedStatus: oembed,
              }),
            );
            const m = await readManifest(dir, entry.date);
            if (m) await writeManifest(dir, { ...m, status: "verified-public", updatedAt: now().toISOString() });
          });
          outcome = "verified";
        } else {
          outcome = missing ? "not-found" : "not-public";
          exitCode = EXIT_CODES.verifyFailed;
          reason = missing ? "video not found via videos.list" : `privacyStatus=${privacy ?? "unknown"} oembed=${oembed}`;
          if (!missing) {
            await persist(`state: verify not public ${opts.slotDate}`, async (dir) => {
              await writeLedger(
                dir,
                LedgerEntrySchema.parse({
                  ...entry,
                  ...(privacy ? { privacyStatus: privacy } : {}),
                  oembedStatus: oembed,
                }),
              );
            });
          }
        }
      } catch (e) {
        if (!(e instanceof StatePushError)) throw e;
        exitCode = EXIT_CODES.statePush;
        reason = redactSecrets(e.message).slice(0, 300);
      }
    }
  }

  const ops = OpsResultSchema.parse({
    job: "verify",
    date: opts.slotDate,
    exitCode,
    exitName: EXIT_NAMES[exitCode] ?? "unknown",
    ...(slug ? { slug } : {}),
    ...(reason ? { reason: redactSecrets(reason) } : {}),
  });
  await mkdir(path.dirname(path.resolve(opts.resultPath)), { recursive: true });
  await writeFile(opts.resultPath, JSON.stringify(ops, null, 2) + "\n");
  setOutput("outcome", outcome);
  appendSummary(
    [
      "| slot date | slug | outcome |",
      "| --- | --- | --- |",
      `| ${opts.slotDate} | ${slug ?? ""} | ${outcome} |`,
    ].join("\n"),
  );
  return { exitCode, outcome };
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export async function run(args: string[]): Promise<void> {
  let a: Record<string, string>;
  try {
    a = parseArgs(args, { booleans: ["state-push"] });
    if (a.date && !DATE_RE.test(a.date)) throw new Error(`invalid date: ${a.date}`);
  } catch (err) {
    console.error(`verify-public: ${err instanceof Error ? err.message : String(err)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const stateDir = a["state-dir"] ?? "data";
  try {
    const yt = createYouTubeClient({
      clientId: need("YT_CLIENT_ID"),
      clientSecret: need("YT_CLIENT_SECRET"),
      refreshToken: need("YT_REFRESH_TOKEN"),
    }) as unknown as YtLike;
    const res = await runVerify(
      {
        slotDate: a.date ?? new Date().toISOString().slice(0, 10),
        stateDir,
        resultPath: a.result ?? path.join("out", "ops", "verify.json"),
        pollMs: Number(a["poll-ms"] ?? 60_000),
        timeoutMs: Number(a["timeout-ms"] ?? 1_200_000),
      },
      {
        yt,
        persist: makePersist(stateDir, a["state-push"] === "true"),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
        now: () => new Date(),
      },
    );
    console.log(`verify-public: outcome=${res.outcome} exit=${res.exitCode}`);
    process.exitCode = res.exitCode;
  } catch (err) {
    console.error(`verify-public: ${redactSecrets(err instanceof Error ? err.message : String(err))}`);
    process.exitCode = EXIT_CODES.verifyFailed;
  }
}
