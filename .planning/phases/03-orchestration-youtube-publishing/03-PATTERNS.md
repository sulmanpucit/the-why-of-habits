# Phase 3: Orchestration & YouTube Publishing - Pattern Map

**Mapped:** 2026-12-13
**Files analyzed:** 27 (new or modified)
**Analogs found:** 24 / 27 (3 have no in-repo analog: GitHub issue upsert, healthchecks ping, git CAS helper; use RESEARCH.md patterns)

All paths are relative to `/Applications/MAMP/htdocs/psychology-explained`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `apps/pipeline/src/commands/daily.ts` | command (orchestrator) | batch / request-response (loop of runDryRun) | `apps/pipeline/src/commands/dry-run.ts` | exact (role), extends |
| `apps/pipeline/src/commands/publish.ts` | command | request-response (external API, side effect) | `apps/pipeline/src/commands/yt-test-upload.ts` | exact |
| `apps/pipeline/src/commands/verify-public.ts` | command | request-response (poll) | `apps/pipeline/src/commands/yt-test-upload.ts` (poll + assert + result JSON) | role-match |
| `apps/pipeline/src/commands/ops-preflight.ts` | command | request-response | `apps/pipeline/src/commands/yt-token-check.ts` | exact |
| `apps/pipeline/src/commands/ops-alert.ts` | command | event-driven (issue + ping) | none in repo (shape from `yt-token-check.ts`) | partial |
| `apps/pipeline/src/ops/issues.ts`, `ops/healthchecks.ts` | utility | request-response | none; `redactSecrets` in `dryrun/stages/audio.ts` for redaction | no analog |
| `apps/pipeline/src/dryrun/types.ts` (modify: EXIT_CODES 16/17/18, `recordMode`) | config/types | n/a | itself (lines 3-11, 13-27) | exact |
| `apps/pipeline/src/dryrun/run.ts` (modify: `applyRecord` failures-only + success-record.json) | service | CRUD | itself (`applyRecord`, lines 114-129) | exact |
| `apps/pipeline/src/commands/dry-run.ts` (modify: `--record-mode` flag) | command | request-response | itself | exact |
| `packages/publishers/src/youtube/schedule.ts` | service | request-response | `packages/publishers/src/youtube/testUpload.ts` | exact |
| `packages/publishers/src/youtube/reconcile.ts` | service | request-response (list/query) | `testUpload.ts` `waitForProcessed` (videos.list pattern) | role-match |
| `packages/publishers/src/youtube/oembed.ts` | utility | request-response | `testUpload.ts` `anonymousWatchOk` (injected fetch) | exact |
| `packages/publishers/src/index.ts` (modify: export new modules) | config (barrel) | n/a | itself | exact |
| `packages/publishers/src/youtube/slot.ts` (nextSlot, pure) | utility | transform | `packages/state/src/select.ts` (pure date logic, DAY_MS, no IO) | role-match |
| `packages/state/src/ledger.ts` | model/service | CRUD (per-day JSON) | `packages/state/src/store.ts` | exact |
| `packages/state/src/manifest.ts` | model/service | CRUD (per-day JSON) | `packages/state/src/store.ts` | exact |
| `packages/state/src/stateBranch.ts` (CAS git helper `withState`) | utility | file-I/O + git | none; reuses `store.ts` path guards | no analog |
| `packages/state/src/store.ts` (modify: StateStore ledger/ops accessors) | service | CRUD | itself | exact |
| `packages/state/src/index.ts` (modify: barrel) | config | n/a | itself | exact |
| `packages/core/src/ops.ts` (LedgerSchema, ManifestSchema, OpsStateSchema) + `index.ts` export | model (zod) | transform/validate | `packages/core/src/contracts.ts` (TopicsFileSchema, HistoryFileSchema, RunRecordSchema) | exact |
| `.github/workflows/daily.yml` | workflow | event-driven (cron) | `.github/workflows/yt-test-upload.yml` + `render-bench.yml` | role-match |
| `.github/workflows/verify.yml` | workflow | event-driven (cron) | `.github/workflows/yt-token-check.yml` | exact |
| `.github/workflows/sweeper.yml` (optional) | workflow | event-driven | `yt-token-check.yml` | role-match |
| `.github/workflows/yt-token-check.yml` (retire/supersede) and `yt-test-upload.yml` (guard) | workflow | n/a | themselves | n/a |
| `.gitignore` (add `/state/`), `scripts/secret-scan.sh` (extend: no `*.mp4`/secrets on state tree) | config | n/a | `scripts/secret-scan.sh` | exact |
| `packages/state/test/ledger.test.ts`, `manifest.test.ts`, `stateBranch.test.ts` | test | CRUD | `packages/state/test/store.test.ts` | exact |
| `packages/publishers/test/schedule.test.ts`, `reconcile.test.ts`, `oembed.test.ts`, `slot.test.ts` | test | request-response | `packages/publishers/test/testUpload.test.ts` | exact |
| `apps/pipeline/test/daily.e2e.test.ts` | test | batch | `apps/pipeline/test/dryRun.e2e.test.ts` | exact |
| `docs/PLATFORM-STATUS.md` / `docs/DRY-RUN.md` (ramp state, runbook) | docs | n/a | themselves | n/a |

## Pattern Assignments

### Command module convention (applies to every file in `apps/pipeline/src/commands/`)

**Dispatcher** `apps/pipeline/src/cli.ts` lines 4-30: a command is `commands/<name>.ts` exporting `async function run(args: string[]): Promise<void>`. The name must match `^[a-z0-9-]+$`. No registration step. Failure = `process.exitCode = N` (preferred, dry-run.ts) or `process.exit(1)` (yt-*).

**Args** `apps/pipeline/src/args.ts`: `parseArgs(args, { booleans: [...] })` returns `Record<string,string>`; flags need a value unless listed in `booleans`.

**Env helper** (copy verbatim from `yt-token-check.ts` lines 3-7 / `yt-test-upload.ts` lines 13-17):
```typescript
function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}
```

---

### `apps/pipeline/src/commands/daily.ts` (command, batch loop over runDryRun)

**Analog:** `apps/pipeline/src/commands/dry-run.ts`

**Imports + OPS-08 comment** (lines 1-12). Daily is the ONLY command allowed to import `runDryRun`, and must NOT import `@pe/publishers` (keep publisher imports in `publish.ts`/`verify-public.ts`):
```typescript
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { LlmClient, VariationPlan } from "@pe/core";
import { parseArgs } from "../args";
import { REPO_ROOT } from "../dryrun/context";
import { runDryRun } from "../dryrun/run";
import type { DryRunOptions } from "../dryrun/types";
import { EXIT_CODES } from "../dryrun/types";
// OPS-08: renders without publishing. This command never imports a publisher.
```

**Usage/arg error pattern** (lines 14-31):
```typescript
let a: Record<string, string>;
try {
  a = parseArgs(args, { booleans: ["record", "offline"] });
} catch (err) {
  console.error(`dry-run: ${err instanceof Error ? err.message : String(err)}\n${USAGE}`);
  process.exitCode = 2;
  return;
}
```

**Fail-closed config check BEFORE touching anything** (lines 33-38):
```typescript
if (!offline && !process.env.ANTHROPIC_API_KEY) {
  console.error(`dry-run: ANTHROPIC_API_KEY is not set (exit ${EXIT_CODES.config})`);
  process.exitCode = EXIT_CODES.config;
  return;
}
```

**LLM client construction** (lines 39-53): lazy `await import("@pe/content/llm")` for `AnthropicLlmClient`, `fetchFn = globalThis.fetch`.

**Options object + runDryRun call** (lines 55-72):
```typescript
const opts: DryRunOptions = {
  date: a.date ?? new Date().toISOString().slice(0, 10),
  record: a.record === "true",
  offline,
  stateDir: a["state-dir"] ?? "data",
  outRoot: a["out-root"] ?? "out/dry-run",
  concurrency: Number(a.concurrency ?? process.env.RENDER_CONCURRENCY ?? 2),
};
const res = await runDryRun(opts, { llm, fetch: fetchFn });
console.log(`dry-run: ${res.runId || "-"} exit=${res.exitCode} cleared=${res.cleared} -> ${res.outDir || "-"}`);
process.exitCode = res.exitCode;
```

**Rollover semantics to implement (D-05, RESEARCH Pattern 11).** Loop up to 3 times; per iteration call `runDryRun`, branch on `res.exitCode`:
- `0` and `res.cleared` -> stop, emit artifact set.
- `10|11|12` -> failure already recorded by `applyRecord` (`recordFailure` / `markTopic rejected`); push state via `withState`, continue to next topic (cooldown makes `selectNextTopic` skip it: `select.ts` `autoSkip`, lines 56-59).
- `13|14` -> stop immediately, alert. `15` -> hard failure.
- Each iteration gets a unique run dir automatically (`makeRunId`, `artifacts.ts` lines 9-23 appends `-2`, `-3`).
- Reserve new exit codes 16/17/18 in `EXIT_CODES`; do not reuse 10-15.

---

### `apps/pipeline/src/dryrun/types.ts` (modify: EXIT_CODES, DryRunOptions)

**Analog:** itself, lines 3-11. Extend, never renumber:
```typescript
export const EXIT_CODES = {
  ok: 0, factcheck: 10, similarity: 11, qa: 12, voices: 13, config: 14, noTopic: 15,
  // Phase 3 additions
  tokenDead: 16, publishFailed: 17, verifyFailed: 18,
} as const;
```
Add `recordMode?: "all" | "failures-only"` to `DryRunOptions` (default `"all"` so Phase 2 tests are unchanged).

### `apps/pipeline/src/dryrun/run.ts` (modify: `applyRecord`)

**Analog:** itself, lines 114-129. The success branch (`appendHistory` + `markTopic used`) must be skipped under `failures-only`; instead write a `success-record.json` artifact via `writeArtifact(ctx, "success-record.json", { slug, historyRecord: toHistoryRecord(ctx) })` (`artifacts.ts` lines 41-46) for the publish job. Keep the failure branches (`reject` -> `markTopic rejected`, `exhausted` -> `recordFailure`) untouched:
```typescript
if (ctx.cleared) {
  await ctx.store.appendHistory(toHistoryRecord(ctx));
  await ctx.store.markTopic(slug, "used", { date: ctx.opts.date });
} else if (ctx.failure?.reason === "reject") {
  await ctx.store.markTopic(slug, "rejected", { reason: `factcheck-reject: ${ctx.failure.issue}` });
} else if (ctx.failure?.reason === "exhausted") {
  await ctx.store.recordFailure(slug, { date: ctx.opts.date, reason: `${ctx.failure.gate}: ${ctx.failure.issue}` });
}
```
Also: `validateOptions` (lines 25-33) is the regex-validation convention for `--date`/`--topic` (DATE_RE, SLUG_RE); reuse for any new command taking those inputs (workflow injection mitigation).

---

### `apps/pipeline/src/commands/publish.ts` (command, request-response with side effect)

**Analog:** `apps/pipeline/src/commands/yt-test-upload.ts`

**Imports** (lines 1-11):
```typescript
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createYouTubeClient, uploadVideo, waitForProcessed /* ... */ } from "@pe/publishers";
import { parseArgs } from "../args";
```

**Client creation from env** (lines 24-28):
```typescript
const yt = createYouTubeClient({
  clientId: need("YT_CLIENT_ID"),
  clientSecret: need("YT_CLIENT_SECRET"),
  refreshToken: need("YT_REFRESH_TOKEN"),
});
```

**Result-record + always-write-result pattern** (lines 30-85): accumulate a `result` object, `try { upload; waitForProcessed; assert } catch { push redacted reason } finally { mkdir + writeFile(result.json) }`, `console.log(JSON.stringify(result))`, then `if (failure || !assertOk) process.exit(1)`. Replace `process.exit(1)` with `process.exitCode = EXIT_CODES.publishFailed`. Remove the `finally { deleteVideo }` block entirely (D-04 / CONTEXT code_context: "drop the delete"). Replace `anonymousWatchOk` loop (lines 58-66) with nothing at upload time (public check moves to verify workflow).

**Poll helper to reuse** `testUpload.ts` `waitForProcessed` (lines 33-48) returns on `processed|rejected|failed`. For a scheduled upload also accept `uploaded` per D-04 (extend the terminal set or add an option).

**Required new ordering (OPS-03, RESEARCH Pattern 4):** (1) read ledger; if `scheduled|verified-public` with videoId, exit 0. (2) reconcile via uploads playlist. (3) write `attempting` marker and push to `state` BEFORE `insert`. (4) insert (no client auto-retry). (5) assert, write receipt, then apply success-record (history append + markTopic used).

**Redaction:** never print raw googleapis error objects; log `code`/`message` only, passed through `redactSecrets` (`apps/pipeline/src/dryrun/stages/audio.ts` lines 30-37; extend the key list with `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`, `HC_PING_URL`).

---

### `packages/publishers/src/youtube/schedule.ts` (service, request-response)

**Analog:** `packages/publishers/src/youtube/testUpload.ts` `uploadVideo` (lines 12-30)

**Core pattern to extend** (private + publishAt, tags, language, notifySubscribers):
```typescript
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
```
New `scheduleVideo` adds: `notifySubscribers: true`, `snippet.tags`, `defaultLanguage: "en"`, `defaultAudioLanguage: "en"`, `status.privacyStatus: "private"`, `status.publishAt`, and passes second arg `{ retry: false }`-style option to disable gaxios auto-replay (assumption A5: verify option name against gaxios types). `containsSyntheticMedia: true` already present; keep it. Unit-test the request body (it is write-only, cannot be read back).

**Assert function:** copy shape of `assertPublic` (lines 50-56, returns `{ ok, reasons[] }`) as `assertScheduled(status, requestedPublishAt)`: require `uploadStatus in {processed, uploaded}`, `privacyStatus === "private"`, `publishAt` equals requested, no `rejectionReason`/`failureReason`:
```typescript
export function assertPublic(status: youtube_v3.Schema$VideoStatus): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (status.privacyStatus !== "public") reasons.push(`privacyStatus=${status.privacyStatus}`);
  if (status.uploadStatus !== "processed") reasons.push(`uploadStatus=${status.uploadStatus}`);
  if (status.rejectionReason) reasons.push(`rejectionReason=${status.rejectionReason}`);
  if (status.failureReason) reasons.push(`failureReason=${status.failureReason}`);
  return { ok: reasons.length === 0, reasons };
}
```
Keep `assertPublic` (verify workflow reuses it against `videos.list`).

**Barrel:** `packages/publishers/src/index.ts` is two `export *` lines; add one per new module.

### `packages/publishers/src/youtube/reconcile.ts` (service, request-response)

**Analog:** `testUpload.ts` `waitForProcessed` (lines 33-48) for the `yt.videos.list({ part, id })` call style and the injectable-client testing style. Flow: `yt.channels.list({ part: ["contentDetails"], mine: true })` (same call style as `yt-token-check.ts` line 18) -> uploads playlist id -> `yt.playlistItems.list` -> `yt.videos.list({ part: ["snippet","status"], id: [...] })` -> match on title + `pe-<slot>` tag. Fallback `search.list forMine` if playlistItems omit private videos (assumption A1).

### `packages/publishers/src/youtube/oembed.ts` (utility)

**Analog:** `testUpload.ts` `anonymousWatchOk` (lines 58-61), injected `fetchFn` for testing:
```typescript
export async function anonymousWatchOk(id: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const res = await fetchFn(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`);
  return res.status === 200;
}
```
New `oembedOk(id, fetchFn)`: GET `https://www.youtube.com/oembed?url=` + `encodeURIComponent("https://www.youtube.com/watch?v="+id)` + `&format=json`, `status === 200`. Never treat as sufficient alone; pair with `privacyStatus === "public"` from `videos.list`.

### `packages/publishers/src/youtube/slot.ts` (pure utility)

**Analog:** pure date math in `packages/state/src/select.ts` (`DAY_MS`, `daysBetween`, no IO, lines 10-11, 41-43). Use RESEARCH `nextSlot` sketch (Code Examples, lines 318-325). Tests at 22:59/23:00/23:01 UTC and month/year boundaries.

---

### `apps/pipeline/src/commands/ops-preflight.ts` (command, request-response)

**Analog:** `apps/pipeline/src/commands/yt-token-check.ts` (whole file, 27 lines). Copy structure; extend failure mapping and exit code:
```typescript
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
```
Changes: regex also matches `invalid_client|unauthorized_client`; `process.exitCode = EXIT_CODES.tokenDead` (16) instead of 1; never log `msg` (only the classified `error` token). Add slot plan + 150-day `tokenMintedAt` check (stored in `state/ops.json`, schema in `@pe/core`).

### `apps/pipeline/src/commands/verify-public.ts` (command)

**Analog:** `yt-test-upload.ts` (poll loop lines 58-66 with `sleep` helper line 19, result-JSON write lines 81-84). Poll `videos.list part=status` until `privacyStatus === "public"` AND `oembedOk`; write ledger `verified-public`; on timeout `process.exitCode = EXIT_CODES.verifyFailed` (18). Exit 0 silently if no ledger slot for the day (D-16).

---

### `packages/core/src/ops.ts` (zod schemas: Ledger, Manifest, OpsState)

**Analog:** `packages/core/src/contracts.ts` lines 28-82. Conventions: `import { z } from "zod"`, a `slug` regex const, `XFileSchema = z.object({ version: z.literal(1), ... })` wrappers, inferred types exported at the bottom (`export type X = z.infer<typeof XSchema>`, lines 139-147). Barrel: add `export * from "./ops";` to `packages/core/src/index.ts` (16 `export *` lines).
```typescript
const slug = z.string().regex(/^[a-z0-9-]+$/);
export const TopicsFileSchema = z.object({ version: z.literal(1), topics: z.array(TopicSchema) });
export const HistoryFileSchema = z.object({ version: z.literal(1), records: z.array(HistoryRecordSchema) });
export type HistoryFile = z.infer<typeof HistoryFileSchema>;
```
Ledger/Manifest fields per RESEARCH Pattern 4 (line 175). Store NO secrets/raw error bodies (public branch).

### `packages/state/src/ledger.ts`, `manifest.ts` (+ StateStore extension)

**Analog:** `packages/state/src/store.ts`

**Path-guarded construction** (lines 33-60): `FileStateStore(dir)` resolves via `real()`, requires dir inside repo root or `os.tmpdir()` (so `./state` in the workspace is valid), `SLUG_RE` check before using any slug in a path (lines 17, 79).

**Atomic write + zod parse on both read and write** (lines 62-80):
```typescript
private async atomicWrite(file: string, data: unknown): Promise<void> {
  const tmp = `${file}.tmp-${process.pid}`;
  await writeFile(tmp, JSON.stringify(data, null, 2) + "\n");
  await rename(tmp, file);
}
async loadHistory(): Promise<HistoryRecord[]> {
  return HistoryFileSchema.parse(JSON.parse(await readFile(this.historyPath, "utf8"))).records;
}
async appendHistory(r: HistoryRecord): Promise<void> {
  const records = await this.loadHistory();
  await this.atomicWrite(this.historyPath, HistoryFileSchema.parse({ version: 1, records: [...records, r] }));
}
```
Per-day files: `ledger/YYYY-MM-DD.json`, `runs/YYYY-MM-DD/manifest.json`; validate the date with `DATE_RE` (`/^\d{4}-\d{2}-\d{2}$/`, as in `artifacts.ts` line 6) before building the path. Extend the `StateStore` interface (lines 9-16) or add sibling `LedgerStore` using the same class conventions. Barrel `packages/state/src/index.ts` is `export * from "./store"; export * from "./select";` add new modules.

### `packages/state/src/stateBranch.ts` (`withState` CAS helper)

**No in-repo analog.** Use RESEARCH Pattern 2 + "State CAS push (bash core)" (lines 327-336). Reuse `FileStateStore` for the mutation step inside the loop. Never `push --force`; max 5 attempts with jittered backoff; re-fetch/reset before every mutation.

---

### `.github/workflows/daily.yml`

**Analog:** `.github/workflows/yt-test-upload.yml` (setup block lines 24-31, cross-run artifact download lines 32-37, secrets env lines 41-44, concurrency lines 17-19, upload-artifact lines 46-52) and `render-bench.yml` (apt deps, upload-artifact lines 111-120).

**Setup block (copy to every job)**:
```yaml
runs-on: ubuntu-24.04
timeout-minutes: 20
steps:
  - uses: actions/checkout@v7
  - uses: pnpm/action-setup@v6
  - uses: actions/setup-node@v7
    with:
      node-version: 22
      cache: pnpm
  - run: pnpm install --frozen-lockfile
```
**Secrets only via step `env:`**:
```yaml
env:
  YT_CLIENT_ID: ${{ secrets.YT_CLIENT_ID }}
  YT_CLIENT_SECRET: ${{ secrets.YT_CLIENT_SECRET }}
  YT_REFRESH_TOKEN: ${{ secrets.YT_REFRESH_TOKEN }}
```
**Artifact handoff between jobs/runs** (publish retry from backup cron):
```yaml
- uses: actions/download-artifact@v7
  with:
    name: ${{ inputs.artifact_name }}
    run-id: ${{ inputs.run_id }}
    github-token: ${{ github.token }}
    path: in/
```
(needs `actions: read`; per-job `permissions`, default is read). Render job uploads `video.mp4`, `metadata.json`, `run.json`, `success-record.json` with `retention-days: 5` (research) instead of 7.
**Concurrency**: job-level groups (`pipeline-render`, `yt-publish`), `cancel-in-progress: false`; NOT workflow-level (RESEARCH Pitfall 1). The `yt-publish` group name already exists in `yt-test-upload.yml` lines 17-19.
**Environment routing**: `environment: ${{ vars.REVIEW_GATE == 'on' && 'youtube-review' || 'youtube-auto' }}`.
**Second checkout** for state: `actions/checkout@v7` with `ref: state`, `path: state`; add `/state/` to `.gitignore`.
**Extra apt deps** (ffmpeg etc.) for the render job: copy from `render-bench.yml` and `ci.yml` (`sudo apt-get update && sudo apt-get install -y ffmpeg`, plus Remotion libs per CLAUDE.md).
**Cron minutes**: off-peak (`17 6 * * *`, `43 10 * * *`).

### `.github/workflows/verify.yml`, `sweeper.yml`

**Analog:** `.github/workflows/yt-token-check.yml` (whole 23 lines: trigger, `permissions: contents: read`, setup block, one env-scoped `pnpm run pipeline <cmd>` step). Add `schedule: - cron: "31 23 * * *"` plus `workflow_dispatch`; `permissions: contents: write` (state push), `issues: write`. Sweeper additionally `actions: write`.

### Test files

**State tests** analog `packages/state/test/store.test.ts`: `mkdtempSync(path.join(os.tmpdir(), "pe-state-"))` in `beforeEach`, seed from `data/*.json`, `describe`/`it` with vitest; imports `../src/store` relatively.
**Publisher tests** analog `packages/publishers/test/testUpload.test.ts`: hand-built fake client cast `as never` (lines 4-16) with call counter, `pollMs: 1` for fast loops, injected `fetch` fake for HTTP (`(async () => ({ status: 200 })) as never`). No network, no mocks library.
**Daily e2e** analog `apps/pipeline/test/dryRun.e2e.test.ts` (offline fixtures `fixtures/dry-run/`, injected `audio`/`render`/`qa` deps in `DryRunDeps`).

## Shared Patterns

### Secrets & redaction
**Source:** `apps/pipeline/src/dryrun/stages/audio.ts` lines 30-37
```typescript
export function redactSecrets(msg: string, env: NodeJS.ProcessEnv = process.env): string {
  let out = msg;
  for (const k of ["FAL_KEY", "ANTHROPIC_API_KEY"]) {
    const v = env[k];
    if (v && v.length >= 4) out = out.replaceAll(v, "***");
  }
  return out;
}
```
**Apply to:** every error string written to ledger, manifest, issue bodies, job summaries, console. Extend the key list with `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`, `YT_CLIENT_ID`, `HC_PING_URL`. `state` branch and issues are PUBLIC.

### Publisher modules read no env
**Source:** `packages/publishers/src/youtube/client.ts` line 15 comment ("Callers pass values in; this module reads no env itself"). `need()` env reads live only in `apps/pipeline/src/commands/*`.

### Injectable I/O for tests
**Source:** `testUpload.ts` (`fetchFn: typeof fetch = fetch`; `yt: youtube_v3.Youtube` parameter). Apply to oembed, reconcile, schedule, healthchecks ping, issue upsert (inject a runner).

### OPS-08 no-publisher-import contract
`apps/pipeline/src/dryrun/**` and `commands/dry-run.ts` and `commands/daily.ts` must never import `@pe/publishers`. There is an existing grep contract (docs/DRY-RUN.md); do not break it.

### Path/ID validation before use
**Source:** `store.ts` `SLUG_RE` (line 17, used line 79), `artifacts.ts` `RUN_ID_RE`/`DATE_RE` (lines 5-6), `run.ts` `validateOptions` (lines 25-33). Apply to any CLI-provided date/slug/run-id that reaches a path or a `gh` argument.

### Atomic JSON persistence with zod
**Source:** `store.ts` `atomicWrite` + `*.parse` on read and write. Apply to ledger, manifest, ops.json.

### Exit-code contract
**Source:** `apps/pipeline/src/dryrun/types.ts` lines 3-11. New codes 16/17/18 appended; set via `process.exitCode`.

### Workflow conventions
**Source:** `.github/workflows/yt-test-upload.yml`: action majors `checkout@v7`, `pnpm/action-setup@v6`, `setup-node@v7` (node 22, `cache: pnpm`), `upload/download-artifact@v7`, `ubuntu-24.04`, explicit `timeout-minutes`, explicit minimal `permissions`.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `apps/pipeline/src/ops/issues.ts` / `ops-alert.ts` | utility | event-driven | No `gh`/issue code exists. Use RESEARCH Pattern 6 (`gh issue list --label ... --json number` then create or comment; `gh label create --force`; run via `child_process` with args array, never a shell string). |
| `apps/pipeline/src/ops/healthchecks.ts` | utility | request-response | No pings exist. Use RESEARCH Pattern 8 (`fetch` with timeout, retries, never fail the run, `::add-mask::` the URL). |
| `packages/state/src/stateBranch.ts` | utility | file-I/O + git | No git-writing code in repo. Use RESEARCH Pattern 2 CAS loop; reuse `FileStateStore` for mutations. |
| `scripts/` state-tree scan (no `*.mp4`) | config | n/a | Extend `scripts/secret-scan.sh` (uses `git ls-files` + PATTERN grep; lines 5-11) for the state tree. |

## Notes for planner

- `data/topics.json` parking of the 3 weak topics (D-08): no schema field; set `failedAttempts: 3` + `lastFailure` on the seeded `state/topics.json` (select.ts `MAX_FAILED_ATTEMPTS`, `autoSkip` lines 56-59).
- `FileStateStore` tests assume 81 topics (`store.test.ts` line ~36); keep `data/` as the test seed when migrating to `state`.
- `yt-test-upload.ts` and its workflow delete videos: leave but do not wire into any live path (RESEARCH Runtime State Inventory).

## Metadata

**Analog search scope:** `apps/pipeline/src`, `apps/pipeline/test`, `packages/{core,state,publishers}/{src,test}`, `.github/workflows`, `scripts`
**Files scanned:** about 30 read in full or in part
**Pattern extraction date:** 2026-12-13
