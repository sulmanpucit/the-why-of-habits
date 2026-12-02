import fs from "node:fs";
import type { youtube_v3 } from "googleapis";

export interface UploadOpts {
  file: string;
  title: string;
  description: string;
  privacyStatus: "public" | "unlisted" | "private";
}

export async function uploadVideo(yt: youtube_v3.Youtube, opts: UploadOpts): Promise<{ id: string }> {
  const res = await yt.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: { title: opts.title, description: opts.description, categoryId: "27" },
      status: {
        privacyStatus: opts.privacyStatus,
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: true,
      },
    },
    media: { body: fs.createReadStream(opts.file) },
  });
  const id = res.data.id;
  if (!id) throw new Error("upload returned no video id");
  return { id };
}

export async function waitForProcessed(
  yt: youtube_v3.Youtube,
  id: string,
  { pollMs = 10000, timeoutMs = 600000 }: { pollMs?: number; timeoutMs?: number } = {},
): Promise<youtube_v3.Schema$VideoStatus> {
  const start = Date.now();
  for (;;) {
    const res = await yt.videos.list({ part: ["status"], id: [id] });
    const status = res.data.items?.[0]?.status ?? {};
    if (status.uploadStatus === "processed" || status.uploadStatus === "rejected" || status.uploadStatus === "failed") {
      return status;
    }
    if (Date.now() - start >= timeoutMs) throw new Error("timeout");
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

export function assertPublic(status: youtube_v3.Schema$VideoStatus): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (status.privacyStatus !== "public") reasons.push(`privacyStatus=${status.privacyStatus}`);
  if (status.uploadStatus !== "processed") reasons.push(`uploadStatus=${status.uploadStatus}`);
  if (status.rejectionReason) reasons.push(`rejectionReason=${status.rejectionReason}`);
  if (status.failureReason) reasons.push(`failureReason=${status.failureReason}`);
  return { ok: reasons.length === 0, reasons };
}

export async function anonymousWatchOk(id: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const res = await fetchFn(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`);
  return res.status === 200;
}

export async function deleteVideo(yt: youtube_v3.Youtube, id: string): Promise<void> {
  await yt.videos.delete({ id });
}
