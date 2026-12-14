import fs from "node:fs";
import type { youtube_v3 } from "googleapis";

export interface ScheduleOpts {
  title: string;
  description: string;
  tags: string[];
  publishAt: string;
}

/**
 * Pure `videos.insert` params minus media. containsSyntheticMedia is write-only on the API, so this builder is
 * the unit-testable source of truth for AI disclosure (D-02). The API has no insert field for comments; the
 * channel default (comments on) applies.
 */
export function buildInsertRequest(opts: ScheduleOpts): youtube_v3.Params$Resource$Videos$Insert {
  return {
    part: ["snippet", "status"],
    notifySubscribers: true,
    requestBody: {
      snippet: {
        title: opts.title,
        description: opts.description,
        tags: opts.tags,
        categoryId: "27",
        defaultLanguage: "en",
        defaultAudioLanguage: "en",
      },
      status: {
        privacyStatus: "private",
        publishAt: opts.publishAt,
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: true,
      },
    },
  };
}

/** Upload without any automatic gaxios retry: insert is a non-idempotent POST (Pitfall 4). */
export async function scheduleVideo(
  yt: youtube_v3.Youtube,
  opts: ScheduleOpts & { file: string },
): Promise<{ id: string }> {
  const res = await yt.videos.insert(
    { ...buildInsertRequest(opts), media: { body: fs.createReadStream(opts.file) } },
    { retry: false, retryConfig: { retry: 0 } } as never,
  );
  const id = res.data.id;
  if (!id) throw new Error("upload returned no video id");
  return { id };
}

/** Polls until processed/rejected/failed or timeout; at timeout returns the last status seen. */
export async function waitForUploadSettled(
  yt: youtube_v3.Youtube,
  id: string,
  { pollMs = 10000, timeoutMs = 600000 }: { pollMs?: number; timeoutMs?: number } = {},
): Promise<youtube_v3.Schema$VideoStatus> {
  const start = Date.now();
  let status: youtube_v3.Schema$VideoStatus = {};
  for (;;) {
    const res = await yt.videos.list({ part: ["status"], id: [id] });
    status = res.data.items?.[0]?.status ?? status;
    const u = status.uploadStatus;
    if (u === "processed" || u === "rejected" || u === "failed") return status;
    if (Date.now() - start >= timeoutMs) return status;
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

export function assertScheduled(
  status: youtube_v3.Schema$VideoStatus,
  requestedPublishAt: string,
): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (status.uploadStatus !== "processed" && status.uploadStatus !== "uploaded") {
    reasons.push(`uploadStatus=${status.uploadStatus}`);
  }
  if (status.rejectionReason) reasons.push(`rejectionReason=${status.rejectionReason}`);
  if (status.failureReason) reasons.push(`failureReason=${status.failureReason}`);
  if (status.privacyStatus !== "private") reasons.push(`privacyStatus=${status.privacyStatus}`);
  const got = status.publishAt ? Date.parse(status.publishAt) : NaN;
  if (Number.isNaN(got) || got !== Date.parse(requestedPublishAt)) reasons.push(`publishAt=${status.publishAt}`);
  return { ok: reasons.length === 0, reasons };
}
