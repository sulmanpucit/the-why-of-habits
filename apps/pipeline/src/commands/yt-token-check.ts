import { createOAuth2, createYouTubeClient } from "@pe/publishers";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export async function run(_args: string[]): Promise<void> {
  const creds = {
    clientId: need("YT_CLIENT_ID"),
    clientSecret: need("YT_CLIENT_SECRET"),
    refreshToken: need("YT_REFRESH_TOKEN"),
  };
  try {
    await createOAuth2(creds).getAccessToken();
    const yt = createYouTubeClient(creds);
    const res = await yt.channels.list({ part: ["snippet"], mine: true });
    const ch = res.data.items?.[0];
    console.log(JSON.stringify({ ok: true, channelTitle: ch?.snippet?.title ?? null, checkedAt: new Date().toISOString() }));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const error = /invalid_grant/.test(msg) ? "invalid_grant" : "error";
    console.log(JSON.stringify({ ok: false, error, checkedAt: new Date().toISOString() }));
    process.exit(1);
  }
}
