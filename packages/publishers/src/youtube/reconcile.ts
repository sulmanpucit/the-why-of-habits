import type { youtube_v3 } from "googleapis";

export interface ExistingUpload {
  videoId: string;
  status: youtube_v3.Schema$VideoStatus;
}

function matches(v: youtube_v3.Schema$Video, tag: string, title: string): boolean {
  return (v.snippet?.tags ?? []).includes(tag) || v.snippet?.title === title;
}

async function fromVideos(
  yt: youtube_v3.Youtube,
  ids: string[],
  tag: string,
  title: string,
): Promise<ExistingUpload | null> {
  if (ids.length === 0) return null;
  const res = await yt.videos.list({ part: ["snippet", "status"], id: ids });
  for (const v of res.data.items ?? []) {
    if (v.id && matches(v, tag, title)) return { videoId: v.id, status: v.status ?? {} };
  }
  return null;
}

/**
 * Looks for an upload that already exists for this day: the uploads playlist first, then search.list as a
 * second source because playlist listing can lag a fresh upload (assumption A1).
 */
export async function findExistingUpload(
  yt: youtube_v3.Youtube,
  { tag, title, max = 10 }: { tag: string; title: string; max?: number },
): Promise<ExistingUpload | null> {
  const ch = await yt.channels.list({ part: ["contentDetails"], mine: true });
  const uploads = ch.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (uploads) {
    const pl = await yt.playlistItems.list({ part: ["contentDetails"], playlistId: uploads, maxResults: max });
    const ids = (pl.data.items ?? []).map((i) => i.contentDetails?.videoId).filter((x): x is string => !!x);
    const hit = await fromVideos(yt, ids, tag, title);
    if (hit) return hit;
  }
  const sr = await yt.search.list({ part: ["id"], forMine: true, type: ["video"], order: "date", maxResults: 10 });
  const ids = (sr.data.items ?? []).map((i) => i.id?.videoId).filter((x): x is string => !!x);
  return fromVideos(yt, ids, tag, title);
}
