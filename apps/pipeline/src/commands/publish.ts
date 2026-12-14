import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { LedgerEntrySchema, OpsResultSchema, RecordIntentSchema, UploadMetadataSchema } from "@pe/core";
import type { LedgerEntry, RecordIntent, UploadMetadata } from "@pe/core";
import {
  assertScheduled,
  createYouTubeClient,
  findExistingUpload,
  nextSlot,
  scheduleVideo,
  waitForUploadSettled,
} from "@pe/publishers";
import {
  FileStateStore,
  StatePushError,
  applyIntent,
  readLedger,
  readManifest,
  takenSlotDates,
  writeLedger,
  writeManifest,
} from "@pe/state";
import { parseArgs } from "../args";
import { redactSecrets } from "../dryrun/stages/audio";
import { EXIT_CODES, EXIT_NAMES } from "../dryrun/types";
import { appendSummary, setOutput } from "../ops/ghOutput";
import { makePersist } from "../ops/persist";
import type { Persist } from "../ops/persist";

// PUB-01 / OPS-03: upload the cleared short as private with publishAt at the next free 23:00 UTC slot.
// This module has no delete path: a published or scheduled video is never removed by the pipeline.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [30_000, 120_000];
const MARGIN_MS = 15 * 60_000;

const USAGE = "Usage: publish --in <artifact dir> --date YYYY-MM-DD [--state-dir data] [--state-push] [--result out/ops/publish.json]";

type YouTube = Parameters<typeof scheduleVideo>[0];

export interface PublishOptions {
  date: string;
  inDir: string;
  stateDir: string;
  runId?: string;
  resultPath: string;
}

export interface PublishDeps {
  yt: YouTube;
  persist: Persist;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
}

export type PublishOutcome = "already-done" | "reconciled" | "uploaded" | "failed";

export interface PublishResult {
  exitCode: number;
  videoId?: string;
  slot?: string;
  outcome: PublishOutcome;
}

function errText(e: unknown): string {
  const r = e as { code?: unknown; status?: unknown; message?: unknown } | null;
  const code = r && (r.code ?? r.status);
  const message = e instanceof Error ? e.message : typeof r?.message === "string" ? r.message : String(e);
  // Only code + message are kept: googleapis errors carry request configs with credentials (T-03-05-02).
  return redactSecrets(`${code !== undefined && code !== null ? String(code) : "error"}: ${message}`)
    .replace(/\s+/g, " ")
    .slice(0, 300);
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, "utf8"));
}

export async function runPublish(opts: PublishOptions, deps: PublishDeps): Promise<PublishResult> {
  if (!DATE_RE.test(opts.date) || Number.isNaN(Date.parse(opts.date))) throw new Error(`invalid date: ${opts.date}`);
  const { yt, persist, now, sleep } = deps;
  const tag = `pe-${opts.date}`;
  let slug: string | undefined;
  let reason: string | undefined;
  let result: PublishResult = { exitCode: EXIT_CODES.publishFailed, outcome: "failed" };

  try {
    result = await publishInner();
  } catch (e) {
    if (e instanceof StatePushError) {
      reason = errText(e);
      result = { exitCode: EXIT_CODES.statePush, outcome: "failed" };
    } else {
      throw e;
    }
  }

  const ops = OpsResultSchema.parse({
    job: "publish",
    date: opts.date,
    exitCode: result.exitCode,
    exitName: EXIT_NAMES[result.exitCode] ?? "unknown",
    ...(slug ? { slug } : {}),
    ...(reason ? { reason } : {}),
  });
  await mkdir(path.dirname(path.resolve(opts.resultPath)), { recursive: true });
  await writeFile(opts.resultPath, JSON.stringify(ops, null, 2) + "\n");
  setOutput("video_id", result.videoId ?? "");
  setOutput("slot", result.slot ?? "");
  setOutput("outcome", result.outcome);
  const env = process.env.PUBLISH_ENVIRONMENT;
  appendSummary(
    [
      "| date | slug | videoId | slot (UTC) | outcome | environment |",
      "| --- | --- | --- | --- | --- | --- |",
      `| ${opts.date} | ${slug ?? ""} | ${result.videoId ?? ""} | ${result.slot ?? ""} | ${result.outcome} | ${env ?? ""} |`,
    ].join("\n"),
  );
  return result;

  async function fail(why: string): Promise<PublishResult> {
    reason = redactSecrets(why).slice(0, 300);
    return { exitCode: EXIT_CODES.publishFailed, outcome: "failed" };
  }

  async function publishInner(): Promise<PublishResult> {
    // (0) validate everything before any API call (T-03-05-03).
    let meta: UploadMetadata;
    let intent: RecordIntent;
    try {
      meta = UploadMetadataSchema.parse(await readJson(path.join(opts.inDir, "metadata.json")));
      intent = RecordIntentSchema.parse(await readJson(path.join(opts.inDir, "success-record.json")));
    } catch (e) {
      return fail(`invalid artifact: ${errText(e)}`);
    }
    if (intent.kind !== "success") return fail(`success-record kind is ${intent.kind}`);
    if (intent.date !== opts.date) return fail(`success-record date ${intent.date} != ${opts.date}`);
    slug = intent.slug;
    const manifest = await readManifest(opts.stateDir, opts.date);
    if (manifest?.slug && manifest.slug !== intent.slug) return fail("manifest slug does not match success-record");
    const file = path.join(opts.inDir, "video.mp4");
    if (!existsSync(file)) return fail("video.mp4 missing from artifact");

    // (1) already scheduled or verified: nothing to do.
    const existing = await readLedger(opts.stateDir, opts.date);
    if (existing && (existing.state === "scheduled" || existing.state === "verified-public") && existing.videoId) {
      return {
        exitCode: 0,
        videoId: existing.videoId,
        ...(existing.slot ? { slot: existing.slot } : {}),
        outcome: "already-done",
      };
    }

    const tags = [...meta.hashtags.map((h) => h.replace(/^#/, "")).filter((h) => h.length > 0), tag];
    let attempts: LedgerEntry["attempts"] = existing ? [...existing.attempts] : [];
    let slot: string | undefined;
    let found: { videoId: string; status: Awaited<ReturnType<typeof waitForUploadSettled>> } | null = null;
    let outcome: "uploaded" | "reconciled" = "uploaded";
    let videoId: string | undefined;
    let status: Awaited<ReturnType<typeof waitForUploadSettled>> = {};

    const base = (): LedgerEntry => ({ version: 1, date: opts.date, slug: intent.slug, tag, state: "attempting", attempts });
    const record = (at: Date, attemptNo: number, o: LedgerEntry["attempts"][number]["outcome"], why?: string) => {
      attempts = [...attempts, { at: at.toISOString(), attemptNo, outcome: o, ...(why ? { reason: why } : {}) }];
    };

    for (let attemptNo = 1; attemptNo <= MAX_ATTEMPTS; attemptNo++) {
      // (a) reconcile against the channel before every insert.
      try {
        found = await findExistingUpload(yt, { tag, title: meta.title });
      } catch (e) {
        record(now(), attemptNo, "error", `reconcile ${errText(e)}`);
        found = null;
        if (attemptNo >= MAX_ATTEMPTS) break;
        await sleep(BACKOFF_MS[attemptNo - 1] ?? BACKOFF_MS[BACKOFF_MS.length - 1]);
        continue;
      }
      if (found) {
        outcome = "reconciled";
        videoId = found.videoId;
        record(now(), attemptNo, "reconciled");
        status = await waitForUploadSettled(yt, found.videoId, { pollMs: 10_000, timeoutMs: 600_000 });
        slot = existing?.slot ?? status.publishAt ?? undefined;
        break;
      }

      // (b+c) claim the slot inside the CAS mutation, and push the attempting marker before insert.
      const at = now();
      let started = attempts;
      await persist(`state: publish attempting ${opts.date}`, async (dir) => {
        const cur = await readLedger(dir, opts.date);
        const taken = await takenSlotDates(dir);
        if (cur?.slot) taken.delete(cur.slot.slice(0, 10));
        const reuse =
          cur && cur.state === "attempting" && cur.slot && Date.parse(cur.slot) > at.getTime() + MARGIN_MS
            ? cur.slot
            : undefined;
        slot = reuse ?? nextSlot(at, taken).toISOString();
        // Build from a copy: withState may re-run this callback after a lost push race.
        const withStarted = [...attempts, { at: at.toISOString(), attemptNo, outcome: "started" as const }];
        await writeLedger(dir, LedgerEntrySchema.parse({ ...base(), attempts: withStarted, slot }));
        started = withStarted;
      });
      attempts = started;

      // (d) upload; the client never retries internally.
      try {
        const res = await scheduleVideo(yt, {
          file,
          title: meta.title,
          description: meta.description,
          tags,
          publishAt: slot!,
        });
        videoId = res.id;
        record(now(), attemptNo, "uploaded");
        // (e) acceptance.
        status = await waitForUploadSettled(yt, res.id, { pollMs: 10_000, timeoutMs: 600_000 });
        outcome = "uploaded";
        break;
      } catch (e) {
        record(now(), attemptNo, "error", errText(e));
        if (attemptNo < MAX_ATTEMPTS) await sleep(BACKOFF_MS[attemptNo - 1] ?? BACKOFF_MS[BACKOFF_MS.length - 1]);
      }
    }

    if (!videoId || !slot) {
      const why = attempts.filter((a) => a.outcome === "error").map((a) => a.reason).pop() ?? "no upload";
      await persist(`state: publish failed ${opts.date}`, (dir) =>
        writeLedger(
          dir,
          LedgerEntrySchema.parse({
            ...base(),
            state: "failed",
            ...(slot ? { slot } : {}),
            ...(videoId ? { videoId } : {}),
          }),
        ),
      );
      return fail(`upload failed after ${MAX_ATTEMPTS} attempts: ${why}`);
    }

    const verdict = assertScheduled(status, slot);
    if (!verdict.ok) {
      await persist(`state: publish failed ${opts.date}`, (dir) =>
        writeLedger(
          dir,
          LedgerEntrySchema.parse({ ...base(), state: "failed", slot, videoId, assert: verdict }),
        ),
      );
      return fail(`acceptance failed: ${verdict.reasons.join(", ")}`);
    }

    // (3) receipt: ledger + success record + manifest in one state commit (D-10).
    await persist(`state: publish scheduled ${opts.date}`, async (dir) => {
      await writeLedger(
        dir,
        LedgerEntrySchema.parse({
          ...base(),
          state: "scheduled",
          slot,
          videoId,
          publishAt: slot,
          assert: verdict,
          privacyStatus: status.privacyStatus ?? "private",
        }),
      );
      await applyIntent(new FileStateStore(dir), intent);
      const m = await readManifest(dir, opts.date);
      if (m) await writeManifest(dir, { ...m, status: "scheduled", updatedAt: now().toISOString() });
    });
    return { exitCode: 0, videoId, slot, outcome };
  }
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
    if (!a.in || !a.date) throw new Error("--in and --date are required");
    if (!DATE_RE.test(a.date)) throw new Error(`invalid date: ${a.date}`);
  } catch (err) {
    console.error(`publish: ${err instanceof Error ? err.message : String(err)}\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const stateDir = a["state-dir"] ?? "data";
  let res: PublishResult;
  try {
    const yt = createYouTubeClient({
      clientId: need("YT_CLIENT_ID"),
      clientSecret: need("YT_CLIENT_SECRET"),
      refreshToken: need("YT_REFRESH_TOKEN"),
    });
    res = await runPublish(
      {
        date: a.date,
        inDir: path.resolve(a.in),
        stateDir,
        ...(process.env.GITHUB_RUN_ID ? { runId: process.env.GITHUB_RUN_ID } : {}),
        resultPath: a.result ?? path.join("out", "ops", "publish.json"),
      },
      {
        yt,
        persist: makePersist(stateDir, a["state-push"] === "true"),
        now: () => new Date(),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      },
    );
  } catch (err) {
    console.error(`publish: ${redactSecrets(err instanceof Error ? err.message : String(err))}`);
    process.exitCode = EXIT_CODES.publishFailed;
    return;
  }
  console.log(`publish: ${a.date} outcome=${res.outcome} exit=${res.exitCode} video=${res.videoId ?? "-"} slot=${res.slot ?? "-"}`);
  process.exitCode = res.exitCode;
}
