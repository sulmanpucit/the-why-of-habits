import { redactSecrets } from "../dryrun/stages/audio";

export interface PingOpts {
  url?: string;
  fetchFn?: typeof fetch;
  body?: string;
  attempts?: number;
  timeoutMs?: number;
  sleepMs?: number;
}

/** Ping healthchecks.io. Never throws and never logs the URL (it is a bearer credential). */
export async function pingHc(kind: "success" | "fail", opts: PingOpts = {}): Promise<boolean> {
  const base = (opts.url ?? process.env.HC_PING_URL ?? "").trim();
  if (!base) {
    console.log("hc: skipped (HC_PING_URL not set)");
    return false;
  }
  const fetchFn = opts.fetchFn ?? fetch;
  const attempts = opts.attempts ?? 3;
  const timeoutMs = opts.timeoutMs ?? 10000;
  const target = kind === "fail" ? `${base.replace(/\/+$/, "")}/fail` : base;
  const body = kind === "fail" && opts.body ? redactSecrets(opts.body).slice(0, 1000) : undefined;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetchFn(target, {
        method: body !== undefined ? "POST" : "GET",
        ...(body !== undefined ? { body } : {}),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) {
        console.log(`hc: ${kind} ping sent`);
        return true;
      }
      console.warn(`hc: ${kind} ping attempt ${i} got HTTP ${res.status}`);
    } catch {
      console.warn(`hc: ${kind} ping attempt ${i} failed`);
    }
    if (i < attempts) await new Promise((r) => setTimeout(r, opts.sleepMs ?? 2000));
  }
  return false;
}
