import { describe, expect, it } from "vitest";
import { findExistingUpload } from "../src/youtube/reconcile";

function fake(opts: {
  playlist: string[];
  search: string[];
  videos: Record<string, { tags?: string[]; title?: string }>;
}) {
  const calls: string[] = [];
  const yt = {
    channels: {
      list: async () => {
        calls.push("channels");
        return { data: { items: [{ contentDetails: { relatedPlaylists: { uploads: "UU1" } } }] } };
      },
    },
    playlistItems: {
      list: async (p: { maxResults: number }) => {
        calls.push(`playlist:${p.maxResults}`);
        return { data: { items: opts.playlist.map((id) => ({ contentDetails: { videoId: id } })) } };
      },
    },
    search: {
      list: async () => {
        calls.push("search");
        return { data: { items: opts.search.map((id) => ({ id: { videoId: id } })) } };
      },
    },
    videos: {
      list: async (p: { id: string[] }) => ({
        data: {
          items: p.id.map((id) => ({
            id,
            snippet: { title: opts.videos[id]?.title ?? "other", tags: opts.videos[id]?.tags ?? [] },
            status: { privacyStatus: "private" },
          })),
        },
      }),
    },
  };
  return { yt: yt as never, calls };
}

describe("findExistingUpload", () => {
  it("matches by tag in the uploads playlist", async () => {
    const { yt, calls } = fake({ playlist: ["a", "b"], search: [], videos: { b: { tags: ["pe-2026-12-14"] } } });
    const r = await findExistingUpload(yt, { tag: "pe-2026-12-14", title: "T" });
    expect(r?.videoId).toBe("b");
    expect(calls).toEqual(["channels", "playlist:10"]);
  });
  it("falls back to title", async () => {
    const { yt } = fake({ playlist: ["a"], search: [], videos: { a: { title: "T" } } });
    expect((await findExistingUpload(yt, { tag: "pe-x", title: "T", max: 3 }))?.videoId).toBe("a");
  });
  it("tries search.list when the playlist has no match", async () => {
    const { yt, calls } = fake({ playlist: ["a"], search: ["s"], videos: { s: { tags: ["pe-2026-12-14"] } } });
    expect((await findExistingUpload(yt, { tag: "pe-2026-12-14", title: "T" }))?.videoId).toBe("s");
    expect(calls).toContain("search");
  });
  it("returns null with no match", async () => {
    const { yt } = fake({ playlist: ["a"], search: ["s"], videos: {} });
    expect(await findExistingUpload(yt, { tag: "pe-2026-12-14", title: "T" })).toBeNull();
  });
});
