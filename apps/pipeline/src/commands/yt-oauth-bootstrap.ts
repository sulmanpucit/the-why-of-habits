import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import http from "node:http";
import { createBootstrapAuth, youtubeFromAuth } from "@pe/publishers";
import { parseArgs } from "../args";

const PORT = 53682;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;

function loadClient(file: string | undefined): { id: string; secret: string } {
  if (file) {
    const j = JSON.parse(readFileSync(file, "utf8"));
    const c = j.installed ?? j.web;
    if (!c?.client_id || !c?.client_secret) throw new Error("client secret file has no installed.client_id/client_secret");
    return { id: c.client_id, secret: c.client_secret };
  }
  const id = process.env.YT_CLIENT_ID;
  const secret = process.env.YT_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Pass --client-secret-file <path> (or set YT_CLIENT_ID and YT_CLIENT_SECRET)");
  return { id, secret };
}

/** Pipe a value into `gh secret set NAME` via stdin so it never appears on screen or in argv. */
function ghSecretSet(name: string, value: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn("gh", ["secret", "set", name], { stdio: ["pipe", "inherit", "inherit"] });
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`gh secret set ${name} exited ${code}`))));
    p.stdin.end(value);
  });
}

function waitForCode(server: http.Server): Promise<string> {
  return new Promise((resolve, reject) => {
    server.once("request", (req, res) => {
      const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
      const code = url.searchParams.get("code");
      res.setHeader("Content-Type", "text/plain");
      if (url.pathname !== "/callback" || !code) {
        res.statusCode = 400;
        res.end("Missing code. You can close this tab.");
        reject(new Error(url.searchParams.get("error") ?? "no code in callback"));
        return;
      }
      res.end("Authorization received. You can close this tab and return to the terminal.");
      resolve(code);
    });
  });
}

/**
 * Usage: yt-oauth-bootstrap --client-secret-file <path> [--expect-channel <UC...>] [--set-secrets]
 * With --set-secrets, the three YT_* secrets are piped straight into `gh secret set`;
 * no secret value is ever printed or written to disk.
 */
export async function run(args: string[]): Promise<void> {
  const raw = args.filter((x) => x !== "--set-secrets");
  const setSecrets = args.includes("--set-secrets");
  const a = parseArgs(raw);
  const client = loadClient(a["client-secret-file"]);
  const oauth2 = createBootstrapAuth(client.id, client.secret, REDIRECT);
  const url = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube"],
  });

  const server = http.createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, "127.0.0.1", resolve);
  });
  console.log("Open this URL in your browser and pick the Brand Account channel 'The Why Of Habits':\n");
  console.log(url + "\n");
  try {
    const code = await waitForCode(server);
    const { tokens } = await oauth2.getToken(code);
    if (!tokens.refresh_token) throw new Error("No refresh token returned (revoke app access and retry)");
    oauth2.setCredentials(tokens);

    const yt = youtubeFromAuth(oauth2);
    const ch = (await yt.channels.list({ part: ["snippet"], mine: true })).data.items?.[0];
    console.log(`Authorized channel: "${ch?.snippet?.title}" (${ch?.id})`);
    if (a["expect-channel"] && ch?.id !== a["expect-channel"]) {
      throw new Error(`Wrong channel: expected ${a["expect-channel"]}. No secrets were set. Re-run and pick the right channel.`);
    }
    const issued = new Date().toISOString();
    if (setSecrets) {
      await ghSecretSet("YT_CLIENT_ID", client.id);
      await ghSecretSet("YT_CLIENT_SECRET", client.secret);
      await ghSecretSet("YT_REFRESH_TOKEN", tokens.refresh_token);
      console.log("Secrets set: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (values not shown).");
    } else {
      console.log("Refresh token (copy to `gh secret set YT_REFRESH_TOKEN`):");
      console.log(tokens.refresh_token);
    }
    console.log(`Token issue date: ${issued}`);
  } finally {
    server.close();
  }
}
