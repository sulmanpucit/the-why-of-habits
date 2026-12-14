// oEmbed public-visibility probe (D-04). Replaces the unreliable anonymous watch-URL probe in the live path.
const ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

type FetchFn = (url: string) => Promise<{ status: number }>;

/** HTTP status of the oEmbed endpoint for a video (0 on network error). Throws on an invalid id. */
export async function oembedStatus(id: string, fetchFn: FetchFn = fetch as unknown as FetchFn): Promise<number> {
  if (!ID_RE.test(id)) throw new Error("invalid video id");
  const url =
    "https://www.youtube.com/oembed?url=" +
    encodeURIComponent(`https://www.youtube.com/watch?v=${id}`) +
    "&format=json";
  try {
    const res = await fetchFn(url);
    return res.status;
  } catch {
    return 0;
  }
}

export async function oembedOk(id: string, fetchFn: FetchFn = fetch as unknown as FetchFn): Promise<boolean> {
  return (await oembedStatus(id, fetchFn)) === 200;
}
