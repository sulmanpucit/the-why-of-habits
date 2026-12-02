import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  anonymousWatchOk,
  assertPublic,
  createYouTubeClient,
  deleteVideo,
  uploadVideo,
  waitForProcessed,
} from "@pe/publishers";
import { parseArgs } from "../args";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function run(args: string[]): Promise<void> {
  const a = parseArgs(args);
  if (!a.file || !a.result) throw new Error("Usage: yt-test-upload --file <mp4> --result <json>");
  const yt = createYouTubeClient({
    clientId: need("YT_CLIENT_ID"),
    clientSecret: need("YT_CLIENT_SECRET"),
    refreshToken: need("YT_REFRESH_TOKEN"),
  });

  const result: Record<string, unknown> = {
    videoId: null,
    privacyStatus: null,
    uploadStatus: null,
    anonymousHttp200: false,
    assertOk: false,
    reasons: [] as string[],
    deleted: false,
    deleteError: null,
    quotaErrors: [] as string[],
    timestamp: new Date().toISOString(),
  };
  let videoId: string | null = null;
  let failure: unknown = null;
  try {
    const { id } = await uploadVideo(yt, {
      file: path.resolve(a.file),
      title: "Psychology Explained pipeline test #Shorts",
      description: "Automated pipeline test upload. Will be deleted.",
      privacyStatus: "public",
    });
    videoId = id;
    result.videoId = id;
    const status = await waitForProcessed(yt, id);
    result.privacyStatus = status.privacyStatus;
    result.uploadStatus = status.uploadStatus;
    const verdict = assertPublic(status);
    await sleep(30_000);
    let ok = false;
    for (let i = 0; i < 3 && !ok; i++) {
      ok = await anonymousWatchOk(id).catch(() => false);
      if (!ok && i < 2) await sleep(10_000 * 2 ** i);
    }
    result.anonymousHttp200 = ok;
    result.reasons = verdict.reasons;
    result.assertOk = verdict.ok && ok;
    if (!ok) (result.reasons as string[]).push("anonymousHttp200=false");
  } catch (e) {
    failure = e;
    const msg = e instanceof Error ? e.message : String(e);
    (result.reasons as string[]).push(`error: ${msg}`);
    if (/quota/i.test(msg)) (result.quotaErrors as string[]).push(msg);
  } finally {
    if (videoId) {
      try {
        await deleteVideo(yt, videoId);
        result.deleted = true;
      } catch (e) {
        result.deleteError = e instanceof Error ? e.message : String(e);
      }
    }
    await mkdir(path.dirname(path.resolve(a.result)), { recursive: true });
    await writeFile(path.resolve(a.result), JSON.stringify(result, null, 2));
  }
  console.log(JSON.stringify(result));
  if (failure || !result.assertOk) process.exit(1);
}
