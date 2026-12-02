import { google, type youtube_v3 } from "googleapis";

export interface YouTubeCreds {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export function createOAuth2(creds: YouTubeCreds) {
  const auth = new google.auth.OAuth2(creds.clientId, creds.clientSecret);
  auth.setCredentials({ refresh_token: creds.refreshToken });
  return auth;
}

/** Callers pass values in; this module reads no env itself. */
export function createYouTubeClient(creds: YouTubeCreds): youtube_v3.Youtube {
  return google.youtube({ version: "v3", auth: createOAuth2(creds) });
}

/** For the one-time local bootstrap flow (no refresh token yet). */
export function createBootstrapAuth(clientId: string, clientSecret: string, redirectUri: string) {
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function youtubeFromAuth(auth: InstanceType<typeof google.auth.OAuth2>): youtube_v3.Youtube {
  return google.youtube({ version: "v3", auth });
}
