# Phase 3: Orchestration & YouTube Publishing - Research

**Researched:** 2026-12-13
**Domain:** GitHub Actions orchestration, `state` branch persistence, YouTube Data API v3 scheduled upload, alerting (GitHub issues + healthchecks.io), review gate via GitHub Environments
**Confidence:** MEDIUM-HIGH (platform behaviour cited from official docs; a few GitHub/YouTube edge behaviours are unverifiable without a live run and are flagged)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Run early (~06:00 UTC), release in US evening via `publishAt` (~23:00 UTC). Backup cron a few hours later, acts only if today's slot has no completed receipt. Upload is `privacyStatus: private` + `publishAt`. Exact minutes are Claude's discretion.
- **D-02:** `status.containsSyntheticMedia = true` on every video (both voices).
- **D-03:** categoryId 27, `selfDeclaredMadeForKids=false`, `notifySubscribers=true`, comments on, `defaultLanguage`/`defaultAudioLanguage` = `en`. Title/description/hashtags from Phase 2 metadata (META-01) unchanged.
- **D-04:** PUB-01 "actually public" in two steps. Upload run asserts accepted (`uploadStatus` processed/uploaded, no `rejectionReason`/`failureReason`, `privacyStatus` private, `publishAt` as requested). A separate verify workflow at ~23:30 UTC confirms public via API and oEmbed 200, records in ledger, alerts if not public. oEmbed replaces the anonymous watch-URL probe.
- **D-05:** Failed topic (exit 10/11/12) rolls over to next auto-selectable topic, max 3 topics per run. Existing failure recording still applies (failed attempts, 3-day cooldown, parking, hard-reject marking). Alert only when all 3 fail or on non-topic failure (13 voices, 14 config); 13/14 stop immediately.
- **D-06:** Failed upload retries the publish job only, never re-render. MP4 + metadata survive as workflow artifact. Publish retries with backoff in-run; backup cron can retry publish only from saved artifact. Every retry first reconciles (ledger `attempting` marker + query channel recent uploads for matching title/tag) before uploading. Retries bounded.
- **D-07:** Low-backlog warning issue below 14 usable queued topics (queued, not parked, not cooling down). Separate from failure issue, never duplicated. Exit 15 still a hard failure.
- **D-08:** Park `talk-to-pets-like-people`, `pushing-your-chair-in`, `never-post-photos` before go-live. Never auto-picked. Re-sourcing is a separate quick task.
- **D-09:** Review gate = GitHub Environment approval (e.g. `youtube-review`, owner as required reviewer). Repo variable (e.g. `REVIEW_GATE=on|off`) routes publish job to gated vs ungated environment. Gate OFF default after the ramp.
- **D-10:** Approval after today's 23:00 UTC slot schedules for the next 23:00 UTC slot with no video; two videos never release on the same day. Pending approval expires after 3 days: auto-rejected/cancelled, nothing published, topic back to queue, not a failure. MP4 artifact retention must cover the 3-day window.
- **D-11:** Ramp: (1) real scheduled workflow in dry-run mode 3 consecutive days (state commits, alerts, healthcheck ping, no upload); (2) live with gate ON ~7 videos; (3) gate OFF. Ramp state recorded in `docs/PLATFORM-STATUS.md` or run docs.
- **D-12:** Gate only switched manually in v1. Auto-trip deferred to Phase 4.
- **D-13:** Dead-man's switch = healthchecks.io free tier. Every successful daily run pings `HC_PING_URL` (GitHub Secret). Period + grace ~26h. No extra keep-alive planned; researcher verifies whether `state` commits count as repo activity for the 60-day rule.
- **D-14:** Alerts to one labelled GitHub issue (run log link + exit-code name; comment if open) and `HC_PING_URL/fail`. Issue auto-closed on next fully successful run. Retries bounded everywhere.
- **D-15:** Token health first step of every run (refresh access token + read channel) before any Sonnet/fal/render spend. On `invalid_grant` fail fast and open "YouTube token dead" issue with re-mint instructions (`yt-oauth-bootstrap`, secret names). Track mint date; reminder issue at 150 days. Consent screen is In production.
- **D-16:** Only problems reported. Healthy run: no email/comment. Summary goes to Actions job summary and `state` branch run manifest.

### Claude's Discretion
Exact cron minutes, backup time, verify time; workflow/job split (render and publish stay separate jobs with artifact handoff); ledger/receipt/manifest schema and `runs/YYYY-MM-DD/manifest.json` layout; how `data/` moves to `state` (checkout/worktree mechanics, `--state-dir`); retry counts/backoff; issue label names and wording; `googleapis` vs raw resumable `fetch`; 3-day pending-approval expiry mechanism (sweeper vs environment wait timer).

### Deferred Ideas (OUT OF SCOPE)
Auto-tripping the review gate (Phase 4); re-sourcing the 3 weak topics; daily "published" digest comment; phone push channel (ntfy/Telegram); TOPIC-04 and OPS-09 (Phase 4); Instagram/TikTok.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PUB-01 | Auto-publish to YouTube Shorts, assert actually public | Scheduled upload (private + publishAt), upload-time assert, 23:30 verify workflow with `videos.list` status + oEmbed (Patterns 3, 5) |
| OPS-01 | Daily cron + backup + concurrency group | Cron/concurrency section; single-pending-slot pitfall (Pitfalls 1, 2) |
| OPS-02 | Run state on `state` branch, no MP4s | State-branch CAS pattern (Pattern 2) |
| OPS-03 | Re-run never double-posts | Ledger + attempting marker + reconcile via uploads playlist (Pattern 4) |
| OPS-04 | One GitHub issue, bounded retries | `gh` issue upsert pattern (Pattern 6) |
| OPS-05 | Token health each run, alerts before expiry | Preflight job, invalid_grant detection, 150-day reminder (Pattern 7) |
| OPS-06 | External dead-man's switch | healthchecks.io start/success/fail pings (Pattern 8) |
| OPS-07 | Review gate off by default | Two environments + `vars.REVIEW_GATE` expression (Pattern 9) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)
- YouTube Shorts only; Instagram/TikTok must not be built. English only. Free GitHub Actions minutes; near-zero budget.
- Remotion packages pinned exact (no `^`); `claude-sonnet-5-5` is writer + fact-checker; `googleapis` 190.0.0 already in `@pe/publishers`.
- OAuth consent screen must be "In production" (done). `containsSyntheticMedia` set honestly.
- Public repo: secrets only in GitHub Secrets; `scripts/secret-scan.sh` guards tracked files. State branch and issues are PUBLIC, so nothing sensitive may be written there.
- Use GSD workflow for edits. Local: Node 22 via nvm, `/usr/bin/git`.
- Config: `nyquist_validation: false` so no Validation Architecture section; `security_enforcement: true`, ASVS L1, block on high.

## Summary

Most of the machinery exists. Phase 2 left a complete `runDryRun` (exit codes 0, 10-15, `cleared` flag, `--record`, `--state-dir`, run directory with `video.mp4`, `metadata.json`, `run.json`), a `FileStateStore`, and a working OAuth client + upload in `@pe/publishers` (`googleapis` 190.0.0, no new packages needed). Phase 3 is therefore mostly new glue: a `daily` orchestrator command (topic rollover loop, state-branch I/O), a publish module (scheduled upload, reconcile, ledger), ops commands (issue upsert, healthcheck ping, token preflight, verify), and three workflows (daily, verify, optional sweeper).

The riskiest unknowns are platform semantics, not code: (a) GitHub concurrency keeps only ONE pending run per group and cancels older pending ones, and a review-gated job waiting for approval holds its concurrency slot, so group placement determines whether a video is silently dropped; (b) GitHub does not document what counts as "repository activity" for the 60-day schedule disable, so state-branch commits cannot be relied on, and the healthchecks.io dead-man's switch is the real safety net; (c) a Data-API `publishAt` in the past publishes immediately, so the "next slot" computation must be right; (d) oEmbed behaviour for private/unlisted/scheduled videos is undocumented, so oEmbed 200 alone does not prove "public" and must be paired with `videos.list` `privacyStatus`.

**Primary recommendation:** Split into `preflight` (token + slot plan, cheap) -> `render` (loop up to 3 topics, upload artifact, push failure records to `state`) -> `publish` (environment-gated, reconcile -> mark attempting -> upload private+publishAt -> assert -> write receipt + success records to `state`), with a separate 23:30 `verify` workflow; all state writes go through a read-modify-write-push retry loop on the `state` branch; success topic/history recording is deferred to the publish job.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Daily/backup scheduling, concurrency | CI (GitHub Actions) | external healthchecks.io | cron on `main` only; dead-man independent of GitHub |
| Topic rollover, render, QA | CI render job (Node pipeline) | state branch | reuses `runDryRun` per attempt |
| Publish idempotency (ledger/receipts) | state branch (JSON) | YouTube API (reconcile) | ledger is source of truth; channel query is the cross-check |
| Scheduled release | YouTube (`publishAt`) | CI verify | release time independent of cron lateness |
| Approval gate | GitHub Environments | repo variable | native reviewer UI + email |
| Alerting | GitHub Issues (`gh`) | healthchecks.io `/fail` | two independent channels |
| Token health | CI preflight job | issue + docs | fail before any paid spend |

## Standard Stack

### Core (all already in repo; no new installs)
| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| googleapis | 190.0.0 | `videos.insert/list`, `playlistItems.list`, `channels.list` | already used in `@pe/publishers`; pinned [VERIFIED: packages/publishers/package.json] |
| zod | 4.6.7 | schemas for ledger, manifest, ops state | repo pattern (every persisted file has a `@pe/core` schema) |
| gh CLI | preinstalled on ubuntu-24.04 runners | issues, run listing/cancel, variable reads | no extra dependency [ASSUMED: preinstalled; already used locally] |
| actions: checkout@v7, pnpm/action-setup@v6, setup-node@v7, upload/download-artifact@v7 | as in existing workflows | | match `yt-test-upload.yml` [VERIFIED: repo] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| googleapis upload | raw resumable `fetch` | Existing code works (multipart for a ~10-20 MB MP4); raw resumable only worth it if timeouts appear. Keep googleapis; set `retry: false`/`retryConfig: {retry: 0}` on `insert` so the client never auto-replays a POST (duplicate risk). [ASSUMED: gaxios default retry behaviour; set explicitly regardless] |

**Package Legitimacy Audit:** No new external packages are recommended; `googleapis` 190.0.0 is already installed and pinned. slopcheck not required. healthchecks.io is called with plain `fetch`. Packages removed: none. Packages flagged: none.

## Architecture Patterns

### System Architecture Diagram
```
cron 06:17 UTC (primary)    cron ~10:43 UTC (backup)    workflow_dispatch
              \                    |                    /
               v                   v                   v
        [preflight]  checkout main + checkout `state` -> ./state
          - token health (refresh + channels.list)   fail -> issue "token dead" + HC /fail, STOP (exit 16)
          - read ./state/runs/<date>/manifest.json + ledger
          - decide: skip (done/awaiting) | full | publish-only(artifact run-id)
          - HC /start
               |
               v  (full)
        [render]  loop <=3 topics: runDryRun(--state-dir state, record=failures-only)
          exit 10/11/12 -> record failure on state (CAS push) -> next topic
          exit 13/14/15 -> stop (alert)     exit 0 -> cleared
          upload-artifact: video.mp4 + metadata.json + run.json + success-record.json (retention 5d)
          manifest: status=rendered
               |
               v
        [publish]  environment: vars.REVIEW_GATE=='on' ? youtube-review : youtube-auto
          (gate ON: waits for owner approval, <=3 days; sweeper cancels stale)
          reconcile(ledger + uploads playlist) -> already exists? yes: record receipt, done
          compute slot (next 23:00 UTC > now+margin, not in ledger)
          ledger: attempting (CAS push)  -> videos.insert(private, publishAt, synthetic=true)
          -> wait processed -> assert accepted -> ledger: scheduled(videoId, slot)
          -> CAS: history append + topic used + manifest done
          -> HC success ping
               |
 cron 23:30 UTC  v
        [verify workflow] ledger slot==today & scheduled -> videos.list privacyStatus + oEmbed 200
          (poll up to ~20 min) -> ledger: verified-public | issue + HC /fail
```
Any failure in any job -> `alert` step: issue upsert (label `pipeline-failure`) + HC `/fail`. Next fully successful run closes the issue.

### Recommended Project Structure
```
apps/pipeline/src/
  commands/daily.ts          # rollover loop + render-side recording (imports runDryRun)
  commands/publish.ts        # reconcile -> attempting -> insert -> assert -> receipt
  commands/verify-public.ts  # 23:30 check
  commands/ops-alert.ts      # issue upsert/close + HC ping (or small shell wrappers)
  commands/ops-preflight.ts  # token check (reuse yt-token-check logic) + slot plan
  ops/                        # issues.ts, healthchecks.ts, exitCodes (extend EXIT_CODES: 16 tokenDead, 17 publish, 18 verify)
packages/publishers/src/youtube/  # client.ts (reuse), schedule.ts (insert w/ publishAt), reconcile.ts, oembed.ts
packages/state/src/            # ledger.ts, manifest.ts, stateBranch.ts (CAS git helper), + extend StateStore
packages/core/src/             # LedgerSchema, ManifestSchema, OpsStateSchema (zod)
.github/workflows/daily.yml, verify.yml, (sweeper inside daily preflight or sweeper.yml)
```
Keep the dry-run code free of publisher imports (OPS-08, existing grep contract). `daily.ts` imports `runDryRun`; the publisher imports live only in `publish.ts`/`verify-public.ts`.

### Pattern 1: Workflow/job layout and concurrency
- Cron only fires from the default branch (`main`). Use off-peak minutes (`17 6 * * *`, `43 10 * * *`, verify `31 23 * * *`) because top-of-hour schedules are the most delayed. [ASSUMED: GitHub guidance; matches CLAUDE.md note that schedules can run 5-30+ min late]
- GitHub keeps at most ONE pending run/job per concurrency group; a newly queued one cancels the older pending one; `cancel-in-progress` defaults false. [CITED: docs.github.com/.../control-the-concurrency-of-workflows-and-jobs] The docs also describe `queue: max` (up to 100 pending, FIFO) which cannot combine with `cancel-in-progress: true` [CITED same page; MEDIUM: newer feature, validate with actionlint/first run before relying on it].
- Use job-level groups, not workflow-level: `render` job group `pipeline-render` (cancel-in-progress false), `publish` job group `yt-publish`. A workflow-level group would be held for up to 3 days while the publish job waits for approval and would block/cancel the next day's runs (Pitfall 1). The ledger, not the group, guarantees no double-post.
- Declare least-privilege `permissions` per workflow/job (repo default is `read`, verified `default_workflow_permissions: read`): daily needs `contents: write` (state push), `issues: write`, `actions: read` (cross-run artifact download), `actions: write` only on the sweeper that cancels runs. [VERIFIED: gh api repo settings]

### Pattern 2: `state` branch with compare-and-swap push
- Create once: orphan branch `state` seeded from `data/` (topics.json, history.json, citation-cache.json), plus `runs/`, `ledger/`, `ops.json`. `myth-denylist.json` stays on `main`. Never add `*.mp4`; add a `.gitignore` on `state` and a CI/secret-scan check that no `*.mp4` is tracked there (OPS-02).
- In workflows: `actions/checkout@v7` a second time with `ref: state`, `path: state`, `fetch-depth: 1`, and credentials persisted for push (the `GITHUB_TOKEN`). `FileStateStore` requires the state dir inside repo root or tmpdir (`findRepoRoot`/`inside` check in `store.ts`), so `./state` inside the workspace is valid; add `/state/` to `.gitignore` on `main`. [VERIFIED: packages/state/src/store.ts]
- All writes go through one helper `withState(fn)`: `git fetch origin state && git reset --hard origin/state` -> apply mutation via the StateStore/ledger functions -> `git commit` -> `git push`; on non-fast-forward rejection loop (max 5, jittered backoff) re-doing fetch/reset/mutate. Read-modify-write inside the loop avoids JSON merge conflicts (daily and verify runs both touch state).
- Prefer per-day files for run data (`runs/2026-12-13/manifest.json`, `ledger/2026-12-13.json`) so concurrent writers rarely touch the same file; only topics.json/history.json are shared, and they are written by render (failures) and publish (success).
- Pushes made with `GITHUB_TOKEN` do not trigger other workflows (so no loop with `ci.yml`, which is `main`-only anyway). [CITED: GitHub docs behaviour of GITHUB_TOKEN events; ASSUMED not re-fetched this session]

### Pattern 3: YouTube scheduled upload + assert
- `videos.insert` request body: `snippet {title, description, tags, categoryId:"27", defaultLanguage:"en", defaultAudioLanguage:"en"}`, `status {privacyStatus:"private", publishAt:<ISO-8601 Z>, selfDeclaredMadeForKids:false, containsSyntheticMedia:true}`, query `notifySubscribers: true`. `publishAt` "can be set only if the video's privacy status is private and the video has never been published"; a past time publishes immediately. [CITED: developers.google.com/youtube/v3/docs/videos]
- Quota: `videos.insert` uses the dedicated Video Uploads bucket, 1 unit, default 100 uploads/day. [CITED: developers.google.com/youtube/v3/docs/videos/insert] (Contradicts older 1,600-unit folklore; Phase 1 live test saw no quota errors.)
- `containsSyntheticMedia` is write-only (not returned by `videos.list`), so assert it was sent by unit test on the request body, not by reading it back. [CITED: videos docs]
- Upload-time assert (D-04): after `waitForProcessed`, require `uploadStatus in {processed, uploaded}` (replace the existing `assertPublic`, which demands public/processed), no `rejectionReason`/`failureReason`, `privacyStatus === "private"`, `publishAt === requested`. Rejection reasons enumerated: copyright, inappropriate, duplicate, termsOfUse, uploaderAccountSuspended, length, claim, uploaderAccountClosed, trademark, legal; failure reasons: conversion, invalidFile, emptyFile, tooSmall, codec, uploadAborted. [CITED: developers.google.com/youtube/v3/docs/videos]
- Slot computation (pure function, unit-tested): next 23:00 UTC strictly later than `now + 15 min`; if ledger already holds that slot (scheduled/attempting) bump by one day. Satisfies D-10 "two videos never release the same day" and the late-approval rule. Never pass a past `publishAt`.
- Mapping Phase 2 metadata: read `metadata.json` unchanged; add a hidden marker tag (e.g. `pe-<slot>`) for reconcile (tags are readable to the owner via `videos.list part=snippet`).
- Unverified-project private lock: Phase 1 evidence shows this project's uploads are NOT forced private (public upload worked) [VERIFIED: docs/PLATFORM-STATUS.md]. The verify workflow is the catch-all if release ever fails.

### Pattern 4: Idempotent publish (OPS-03) - reconcile before every attempt
1. Read `ledger/<date>.json`. If `state` in {scheduled, verified-public} with a `videoId` -> done, do nothing.
2. If `attempting` exists (previous run crashed between marker and receipt) or this is any retry: query the channel for a match. Use `channels.list part=contentDetails mine=true` -> uploads playlist id -> `playlistItems.list` (1 unit/call, vs `search.list` at 100 units) -> `videos.list part=snippet,status` for the newest ~10 -> match on title and marker tag. Found -> write receipt from it, skip upload. [ASSUMED: owner-authorized `playlistItems` includes private/scheduled uploads; verify in ramp stage 1/2 with a manual probe, fall back to `search.list forMine=true type=video` if not]
3. Not found -> write `attempting {at, slot, attemptNo}` with `withState` and PUSH before calling `insert` (marker must be durable before the side effect).
4. `insert` with no automatic client retries; bounded outer retry (3 attempts, 30s/2m/8m) where EVERY retry re-runs step 2.
5. Write the receipt (`scheduled`, videoId, publishAt, assert result) and only then record success state (history + topic used + manifest). Crash after upload but before receipt is healed by step 2 on the next run.
- Schema (zod in `@pe/core`): `Ledger {date, slug, runId, slot, state: 'attempting'|'scheduled'|'verified-public'|'failed'|'expired', attempts[], videoId?, publishAt?, assert?, verifiedAt?, oembedStatus?}`. `Manifest {date, runId, status, topicAttempts[{slug, exitCode, name}], renderRunId, artifactName, voice, provider, stageMs, cleared}`. Never store secrets, tokens, or raw API error bodies (public branch).

### Pattern 5: Verify workflow (PUB-01 "actually public")
- Cron ~23:31 UTC reads today's ledger slot. Poll up to ~20 min (every 60s): `videos.list part=status id=<id>` expecting `privacyStatus==="public"` AND `GET https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json` returns 200. Then ledger -> `verified-public`. Else open/update issue + HC `/fail`. [CITED: D-04]
- Empirical oEmbed facts (curl, 2026-12-13): public video 200, the Phase 1 deleted test video `nnDl7_y9Fx4` 404, malformed id 400. [VERIFIED: curl] Behaviour for private/unlisted/scheduled videos is undocumented; do not treat oEmbed 200 as sufficient (an unlisted video likely also returns 200). Require the API `privacyStatus==="public"` as the authoritative check and oEmbed as the anonymous-reachability check. [ASSUMED for private/unlisted codes]
- No video that day (gate waiting, no cleared topic) -> verify exits 0 silently; absence alerts come from the daily run's failure path and the dead-man's switch.

### Pattern 6: Single-issue alerting (OPS-04)
- `gh issue list --label pipeline-failure --state open --json number` -> if empty `gh issue create --label pipeline-failure --title ... --body ...`, else `gh issue comment`. Ensure labels with `gh label create <name> --force` first. Separate labels: `pipeline-failure`, `token-dead`, `low-backlog`, `verify-failed`, `token-reminder`. Close `pipeline-failure` with `gh issue close --comment` at the end of a fully successful run (verify-failed closes on verified-public).
- Body: run URL (`$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID`), exit-code NAME, date, topic slug, and a redacted one-line reason via the existing `redactSecrets`. Issues are public: no tokens, no raw response bodies, no ElevenLabs/Anthropic payloads. Needs `issues: write`. Use `GH_TOKEN: ${{ github.token }}`.
- Race: two jobs failing simultaneously can both see "no open issue". Alert step runs in a single final job (`needs: [...]`, `if: failure()`), serializing it; also put it in concurrency group `ops-alert`.

### Pattern 7: Token health (OPS-05)
- Preflight job reuses `yt-token-check` logic: `createOAuth2(creds).getAccessToken()` then `channels.list mine=true`. Detect `invalid_grant` (already coded); add `invalid_client` and `unauthorized_client` mapping to the same exit (16 `tokenDead`). Fail the workflow before render so no Sonnet/fal spend.
- Google refresh-token expiry causes for production apps: unused 6 months, user revokes/changes password with Gmail scopes, 100-token-per-client cap. [CITED: Google OAuth 2.0 docs; ASSUMED not re-fetched this session] Daily use keeps the token fresh, so the real risk is revocation or client-secret rotation; hence fail-fast + issue.
- Mint date: store `tokenMintedAt` (2026-12-02 12:28 UTC per PLATFORM-STATUS) in `state/ops.json`; preflight opens a `token-reminder` issue once at >=150 days (due ~2027-05-01) and updates `ops.json.reminderOpened`. Re-mint bootstrap resets the date (document in the issue body: run `yt-oauth-bootstrap`, then update `YT_REFRESH_TOKEN` secret, and edit ops.json).
- Checking the secret from the issue body: list secret NAMES only.

### Pattern 8: Dead-man's switch (OPS-06)
- healthchecks.io Hobbyist (free): 20 checks, 100 log entries/check. [CITED: healthchecks.io/pricing] Ping URLs: `/<uuid>`, `/start`, `/fail`, `/<exit-status 0-255>`, optional `?rid=<uuid>` to pair start/finish, POST body up to 100 kB stored; limit 5 pings/min/check. [CITED: healthchecks.io/docs/http_api] Use `curl -fsS -m 10 --retry 3 "$HC_PING_URL[/start|/fail]?rid=$RID"`; ping failures must never fail the run (`|| true`).
- Treat `HC_PING_URL` as a secret (anyone with it can ping success): never echo it, add `::add-mask::`.
- What counts as "successful daily run" when the gate is ON and approval takes up to 3 days: ping success at the end of the `render` job (video produced and queued) so the switch measures "pipeline ran", not "owner approved". Ping `/fail` from any failing job. Optionally a second check (`HC_VERIFY_PING_URL`) for the 23:30 verify workflow. In dry-run ramp (stage 1) ping at the end of the dry job.
- Configure period 1 day + grace 2 h (~26h total, matches D-13). Owner setup steps are manual, one at a time (signup, create check, copy URL to secret `HC_PING_URL`).
- 60-day schedule auto-disable: GitHub states only "no repository activity has occurred in 60 days" for public repos and does NOT define activity. [CITED: docs.github.com disabling-and-enabling-a-workflow] Web search found no authoritative definition; community-sourced hints only. Treat state-branch commits as NOT proven to reset the clock. Safety nets: (1) the dead-man's switch catches a disabled schedule within ~26h; (2) cheap belt-and-braces: preflight calls `gh api -X PUT repos/{repo}/actions/workflows/daily.yml/enable` (a no-op on an enabled workflow; effect on the 60-day timer unverified [ASSUMED]); (3) the owner pushes to `main` anyway during Phase 3/4 work. Do not plan a bot commit to `main`. Recovery runbook: re-enable in UI/`gh workflow enable`.

### Pattern 9: Review gate (OPS-07, D-09/D-10)
- Two environments: `youtube-review` (required reviewer = owner) and `youtube-auto` (no rules). Job: `environment: ${{ vars.REVIEW_GATE == 'on' && 'youtube-review' || 'youtube-auto' }}`. The `vars` context is allowed in `jobs.<id>.environment`. [CITED: docs.github.com/.../reference/contexts availability table]
- Required reviewers: up to 6; only one must approve. **Do not enable "Prevent self-review"**: the owner is both the only reviewer and (typically) the run's actor, so it would deadlock. [CITED: docs managing-environments-for-deployment]
- Free plan supports environments for public repos. [CITED: same page] Restrict both environments to the `main` deployment branch.
- Default `REVIEW_GATE` unset/`off` is the post-ramp default; ramp stage 2 sets `on` via `gh variable set REVIEW_GATE --body on` (owner manual step).
- Approval timeout: GHES docs state an unapproved job is cancelled/failed after 30 days; current github.com docs fetched here do not state a timeout. [CITED: GHES docs via search; MEDIUM] The 3-day expiry (D-10) therefore needs our own sweeper: in the preflight of each daily run (or a small `sweeper.yml`) run `gh run list --workflow daily.yml --status waiting --json databaseId,createdAt` and `gh run cancel <id>` for runs older than 3 days (needs `actions: write`); mark manifest `expired`, topic untouched. Because success recording is deferred to publish, a cancelled run leaves the topic queued automatically (not a failure, no cooldown).
- Late approval -> slot function (Pattern 3) yields the next free 23:00 UTC slot. The owner can still delete/reject by cancelling the run.
- Artifact retention: render job `retention-days: 5` (covers 3-day window + backup retry buffer; existing workflows use 7).
- History caveat: while approval pends, history does not yet include that video, so next day's variation/similarity gates cannot see it; acceptable (owner reviews daily during ramp). Document, do not over-engineer.

### Pattern 10: Go-live ramp mode
- Repo variable `PUBLISH_MODE=dry|live` (default `dry` at first). Dry mode runs the full real pipeline, writes `runs/<date>/manifest.json` and pings healthchecks, but skips the publish job's upload and does NOT mark topics used or append history (so 3 dry days do not burn topics). Failure recording still applies (it is the Phase 2 behaviour and exercises state commits and alerts). Record ramp progress in `docs/PLATFORM-STATUS.md`. Dry mode costs a few cents/day of Sonnet + fal.

### Pattern 11: Topic rollover (D-05)
- `daily.ts` calls `runDryRun` up to 3 times in one process; each call re-reads state (`topicStage` reloads from the state dir) and `selectNextTopic` already skips parked (`failedAttempts>=3`) and cooling-down topics (`FAILURE_COOLDOWN_DAYS=3`, `lastFailure.date` = run date, so a topic that just failed is skipped by the next iteration). [VERIFIED: packages/state/src/select.ts]
- Rollover on exit 10/11/12 only. 13/14 stop and alert immediately; 15 (no topic) is a hard failure. `runDryRun` today records history + marks used on success when `--record`; split it so live mode records only FAILURES at render time (`recordFailure`/`rejected`) and passes a `success-record.json` (HistoryRecord + slug) through the artifact for the publish job to apply. Implement as an option (e.g. `recordMode: 'all' | 'failures-only'`) so Phase 2 behaviour and tests are unchanged.
- Failure records must reach `state` between iterations (call `withState` after each failed attempt) so a crash mid-loop does not re-pick the same topic.
- Each iteration needs its own `--out-root` run dir (`makeRunId` already allocates unique ids). Artifact only the cleared run.
- Low backlog (D-07): count usable topics after selection (queued, not parked, not cooling) and open a `low-backlog` issue if <14; dedupe by label as in Pattern 6.

### Pattern 12: Parking the three weak topics (D-08)
- No `parked` field exists. Parking is `failedAttempts >= MAX_FAILED_ATTEMPTS (3)`. Seed `state/topics.json` with `failedAttempts: 3` and a `lastFailure` reason for the three slugs. No schema change. [VERIFIED: select.ts `autoSkip`] Explicit `--topic` still bypasses parking (by design).

### Anti-Patterns to Avoid
- Workflow-level concurrency group around a gated publish job (blocks/cancels later days, Pitfall 1).
- Recording history/topic-used at render time (burns topics when approval expires, breaks D-10).
- Letting the HTTP client auto-retry `videos.insert`.
- Committing MP4s, tokens, or raw error bodies to `state` or issues.
- Using the anonymous watch URL (200 for deleted ids) or oEmbed alone as the "public" proof.
- Importing publishers from dry-run code (OPS-08 contract).
- Hand-editing the 3 weak topics to a new `parked` schema now (needless migration).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| OAuth refresh/token exchange | custom refresh loop | `google.auth.OAuth2` (existing `createOAuth2`) | handles refresh, errors (`invalid_grant`) |
| Approval UI/notification | custom Slack/email approval bot | GitHub Environment required reviewers | native email, artifact download, audit trail |
| Dead-man's switch | self-hosted cron monitor | healthchecks.io | must be independent of GitHub |
| Issue dedupe | custom DB of alerts | `gh issue list --label` upsert | issue state is the dedupe state |
| Run-scheduling of release | custom wait-then-publish job | YouTube `publishAt` | immune to cron drift/retries |
| JSON merge on state branch | 3-way merge code | CAS fetch/reset/mutate/push loop | deterministic, no merge conflicts |
| Env/path validation | ad hoc | existing `FileStateStore` guards + zod schemas | already hardened (slug regex, path containment) |

## Runtime State Inventory
(Migration of `data/` run state to `state` branch.)

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `data/topics.json`, `data/history.json`, `data/citation-cache.json` on `main` (state read by `--state-dir data` default) | Data migration: seed orphan `state` branch from them (+ D-08 parking edits). Code edit: workflows pass `--state-dir state`; keep `data/` seed on `main` for tests/local or remove after cutover (decide in plan; document single source of truth) |
| Live service config | healthchecks.io check (new), GitHub Environments `youtube-review`/`youtube-auto` (new, UI-only config), repo variables `REVIEW_GATE`, `PUBLISH_MODE`; none exist yet (`gh api .../environments` returns only `github-pages`) | Owner manual steps, one at a time, wait for "done" |
| OS-registered state | None (CI only; verified no local schedulers involved) | None |
| Secrets/env vars | Existing: ANTHROPIC_API_KEY, FAL_KEY, YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN. New: `HC_PING_URL` (+ optional `HC_VERIFY_PING_URL`) | Owner adds secret; no rename of existing |
| Build artifacts | `.github/workflows/yt-test-upload.yml` (delete-after-upload test flow) stays but must not be used in live; `yt-token-check.yml` superseded by preflight | Keep or retire; do not leave a manual workflow that can delete live videos without owner intent |

## Common Pitfalls

### Pitfall 1: Concurrency group silently drops a day's video
**What goes wrong:** Only one pending run per group; newer cancels older pending. A gated publish job waiting days for approval holds the slot; day N+2 cancels day N+1's pending publish.
**How to avoid:** Job-level groups (render vs publish); publish idempotent by ledger; topic recorded as used only after receipt so a cancelled pending job leaves the topic queued. Consider `queue: max` after validating it. The backup cron's `skip` decision reads manifest status `awaiting-approval` so it does not re-render.
**Warning signs:** "Canceled" runs in Actions list with no ledger entry.

### Pitfall 2: Schedule silently disabled / late
**What goes wrong:** 60-day inactivity disables cron; definition of activity is undocumented; schedules drift.
**How to avoid:** healthchecks.io is the safety net; `publishAt` fixes release time; backup cron; off-peak minutes.

### Pitfall 3: `publishAt` in the past publishes immediately
**How to avoid:** slot function with 15-min margin; unit-test around 22:59/23:00/23:01 UTC and month/year boundaries; never use local time.

### Pitfall 4: Double upload after crash/timeout
**What goes wrong:** Upload accepted but response lost; retry uploads a duplicate (YouTube may also flag `duplicate`).
**How to avoid:** Pattern 4 (durable attempting marker pushed before insert, reconcile before every attempt, no client auto-retry).

### Pitfall 5: State-branch write races
**What goes wrong:** daily, verify, and sweeper push concurrently -> non-fast-forward or lost update.
**How to avoid:** CAS loop with re-read; per-day files; verify writes only its own ledger file. Never `git push --force`.

### Pitfall 6: Self-review deadlock / gate not applied
**What goes wrong:** "Prevent self-review" on with sole reviewer; or gate variable typo routes to ungated env silently.
**How to avoid:** leave self-review off; unit/dry-check expression; log which environment ran in the job summary; ramp stage 2 explicitly confirms the job showed "Waiting".

### Pitfall 7: Secret/PII leakage in public places
**What goes wrong:** Issue bodies, job summaries, state manifests are public. Error strings can contain tokens or request bodies.
**How to avoid:** run all error text through `redactSecrets`; never `set -x` in steps with secrets; pass secrets via `env:` only to the steps that need them; `::add-mask::` for HC URL; extend `scripts/secret-scan.sh` to scan the `state` branch tree in CI; do not log full googleapis error objects (they can include request config with Authorization headers: log `error.code`/`message` only). [ASSUMED: gaxios errors carry config headers; redaction is cheap regardless]

### Pitfall 8: oEmbed 200 false-positive
**How to avoid:** pair with API `privacyStatus==="public"`.

### Pitfall 9: Artifact expiry vs approval window
**How to avoid:** `retention-days: 5`; backup publish-only path downloads by `renderRunId` stored in manifest (`actions/download-artifact@v7` with `run-id` + `github-token`, same pattern as `yt-test-upload.yml`; needs `actions: read`).

### Pitfall 10: Exit-code reuse
**How to avoid:** new named codes (16 tokenDead, 17 publishFailed, 18 verifyFailed) added to `EXIT_CODES`; keep 0, 10-15 semantics (docs/DRY-RUN.md contract).

### Pitfall 11: Dry-ramp burns real topics
**How to avoid:** `PUBLISH_MODE=dry` skips success recording (Pattern 10).

## Code Examples

### Scheduled insert request (sketch)
```typescript
// Source: developers.google.com/youtube/v3/docs/videos (publishAt, containsSyntheticMedia)
const res = await yt.videos.insert(
  {
    part: ["snippet", "status"],
    notifySubscribers: true,
    requestBody: {
      snippet: { title, description, tags: [...tags, `pe-${slot}`], categoryId: "27",
                 defaultLanguage: "en", defaultAudioLanguage: "en" },
      status: { privacyStatus: "private", publishAt: slotIso, // e.g. 2026-12-14T23:00:00.000Z
                selfDeclaredMadeForKids: false, containsSyntheticMedia: true },
    },
    media: { body: fs.createReadStream(file) },
  },
  { retry: false }, // never auto-replay a non-idempotent POST [ASSUMED option name; verify against gaxios types]
);
```

### Next release slot (pure, testable)
```typescript
export function nextSlot(now: Date, taken: Set<string>, hourUtc = 23, marginMs = 15 * 60_000): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc));
  while (d.getTime() <= now.getTime() + marginMs || taken.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}
```

### State CAS push (bash core)
```bash
for i in 1 2 3 4 5; do
  git -C state fetch origin state && git -C state reset --hard origin/state
  node apply-mutation.mjs   # reads/writes ./state via StateStore + ledger helpers
  git -C state add -A && git -C state commit -m "state: $RUN_ID" || exit 0
  git -C state push origin HEAD:state && exit 0
  sleep $((RANDOM % 5 + i * 2))
done; exit 1
```

### Environment routing
```yaml
publish:
  needs: render
  environment: ${{ vars.REVIEW_GATE == 'on' && 'youtube-review' || 'youtube-auto' }}
  concurrency: { group: yt-publish, cancel-in-progress: false }
```

### Healthcheck ping
```bash
curl -fsS -m 10 --retry 3 "${HC_PING_URL}/start?rid=${RID}" >/dev/null || true
```

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Anonymous watch-URL probe (200 for deleted ids) | `videos.list` privacyStatus + oEmbed | accurate "public" assertion |
| 1,600-unit upload quota assumption | `videos.insert` 1 unit, 100 uploads/day bucket [CITED] | quota not a constraint |
| 7-day Testing token expiry | In production: no 7-day expiry | token dead = revoked/secret rotated |
| Single pending run only | `queue: max` available (up to 100 pending) [CITED, validate] | optional mitigation |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `playlistItems` on the owner's uploads playlist lists private/scheduled videos | Pattern 4 | Reconcile misses an uploaded video -> possible duplicate; fallback `search.list forMine` (100 units, fine) |
| A2 | oEmbed returns non-200 for private videos and (likely) 200 for unlisted | Pattern 5 | None if API privacyStatus remains authoritative |
| A3 | State-branch commits may not reset the 60-day schedule timer; `workflow enable` effect unverified | Pattern 8 | Schedule disabled; caught by dead-man within ~26h |
| A4 | `gh` CLI preinstalled on ubuntu-24.04 | Standard Stack | Add install step |
| A5 | gaxios `retry:false` option name/behaviour on `videos.insert` | Code Examples | Unintended duplicate retry; mitigated by reconcile |
| A6 | Unapproved gated job auto-expires at 30 days on github.com (only GHES docs found) | Pattern 9 | Sweeper handles 3-day case regardless |
| A7 | Cron top-of-hour delays; off-peak minute choice helps | Pattern 1 | Cosmetic; publishAt makes it moot |
| A8 | `GITHUB_TOKEN` pushes don't trigger workflows; gh errors may include auth headers | Pattern 2, Pitfall 7 | Extra CI runs / possible leak; redact anyway |
| A9 | Google refresh-token revocation causes list (6-month unused, password change w/ Gmail scopes, 100-token cap) | Pattern 7 | Reminder date choice only |

## Open Questions (RESOLVED)

1. **Does `queue: max` suffice instead of splitting groups?**
   - Known: documented, FIFO up to 100 pending, can't combine with `cancel-in-progress: true`.
   - Unclear: interaction with environment waiting jobs.
   - Recommendation: use job-level groups plus ledger idempotency (works without it); evaluate `queue: max` as an optional hardening in plan.
   - RESOLVED: `queue: max` is not used. Plans 03-04/03-07 use job-level groups (`pipeline-render`, `yt-publish`, cancel-in-progress false) plus ledger idempotency (03-05). A pending publish that the `yt-publish` group cancels is reset to `expired` (topic back to queue) by the 03-07 sweeper.
2. **Does a private+`publishAt` upload from this unverified-in-practice project release publicly at the slot?** Phase 1 only proved a direct public upload. The first live video (gate ON) answers this; verify workflow alerts if not. Plan one manual early scheduled test before ramp stage 2 (reuse an old artifact, short-delay `publishAt`, delete after).
   - RESOLVED: answered by the first gated real video in plan 03-10 Task 3 (no throwaway test upload); verify.yml (03-08) alerts through the failure issue + HC `/fail` path if it is not public after the slot.
3. **Where does the `daily.yml` dry/live decision live for backup `publish-only`?** Recommend manifest `status` drives it (rendered | awaiting-approval | scheduled | done).
   - RESOLVED: implemented as the pure `decideAction` in plan 03-04 (skip | full) and extended in 03-07 (publish-only, ledger + mode + approval inputs); manifest status plus ledger state drive it, including `approval-rejected` and `expired` as skip states.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node 22 + pnpm | pipeline | yes (nvm, local) | 22 | n/a |
| GitHub Actions ubuntu-24.04 | all jobs | yes (existing workflows) | | |
| gh CLI (local) | repo settings, setup | yes | authenticated (queried repo, secrets) | |
| GitHub Environments (public repo, Free) | gate | supported [CITED]; none yet created | | owner manual step |
| healthchecks.io account | OPS-06 | no (owner signup) | | blocks OPS-06 acceptance; manual step |
| Repo secrets HC_PING_URL | OPS-06 | no | | owner step |
| Repo variables REVIEW_GATE / PUBLISH_MODE | OPS-07/ramp | none yet (`gh variable list` empty) | | owner/`gh variable set` |
| `state` branch | OPS-02 | no (remote only has `main`) | | create orphan in a plan task |

**Missing with no fallback:** healthchecks.io signup + secret (manual, one step per message, wait for "done").

## Security Domain

### Applicable ASVS Categories (L1)
| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | yes (service OAuth) | `google.auth.OAuth2` refresh-token flow; secrets only in GitHub Secrets |
| V3 Session Management | no | n/a |
| V4 Access Control | yes | environment required reviewer, least-privilege `permissions`, `main`-only environments, branch protection not needed for `state` but writes only by `GITHUB_TOKEN` |
| V5 Input Validation | yes | zod for ledger/manifest/ops/metadata; slug/date regexes (existing); validate `metadata.json` before upload (title <100, description <=5000 bytes, tags <=500 chars) |
| V6 Cryptography | no hand-rolled | HTTPS only; no custom crypto |
| V7/V8 Logging & data protection | yes | `redactSecrets`, `::add-mask::`, no secrets in public state/issues/summaries |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Refresh token / client secret leak via logs, issue bodies, artifacts, error objects | Information disclosure | env-scoped secrets, redaction, never log gaxios error config, secret-scan on `state` tree |
| Over-broad `GITHUB_TOKEN` | Elevation of privilege | explicit per-job `permissions`; `actions: write` only on sweeper; default stays read |
| Workflow injection via issue/PR text or `workflow_dispatch` inputs in `run:` | Tampering | pass inputs via `env:`, validate `--date`/`--topic` regexes (existing `validateOptions`); no `pull_request_target`; fork PRs get no secrets |
| State-branch write race / lost update | Tampering | CAS loop, per-day files, no force-push |
| Double publish (replay) | Repudiation/DoS | ledger + attempting marker + reconcile |
| HC ping URL leak (spoof "healthy") | Spoofing | store as secret, mask, rotate if leaked |
| Third-party action supply chain | Tampering | stay on first-party/major-pinned actions already used; avoid new third-party actions |
| Unreviewed content published (inauthentic/AI-slop risk) | n/a policy | review gate ramp; `containsSyntheticMedia=true`; `cleared===true && offline===false` publish precondition (docs/DRY-RUN.md) |

## Sources

### Primary (HIGH)
- docs.github.com control-the-concurrency-of-workflows-and-jobs (pending semantics, `queue: max`)
- docs.github.com managing-environments-for-deployment (reviewers, self-review, Free plan public repos)
- docs.github.com reference/contexts (`vars` allowed in `jobs.<id>.environment`, `.concurrency`, `.if`)
- docs.github.com disabling-and-enabling-a-workflow (60-day rule; activity undefined)
- developers.google.com/youtube/v3/docs/videos and /videos/insert (publishAt, containsSyntheticMedia, status enums, quota bucket)
- healthchecks.io/docs/http_api and /pricing (ping formats, free limits)
- Repo inspection: `apps/pipeline/src/dryrun/*`, `packages/state/src/*`, `packages/publishers/src/youtube/*`, workflows, `docs/DRY-RUN.md`, `docs/PLATFORM-STATUS.md`; `gh api` queries (workflow permissions default read, no environments, no variables, remote has only `main`); curl oEmbed probes.

### Secondary (MEDIUM)
- Web search: GHES docs on 30-day approval timeout; community threads on 60-day disable.

### Tertiary (LOW)
- Behaviour of oEmbed for private/unlisted/scheduled; playlistItems visibility of private videos; gaxios retry option.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (nothing new; existing pinned deps)
- Architecture: MEDIUM-HIGH (job/concurrency/ledger design follows cited semantics; gate+concurrency interaction to be proven in ramp)
- Pitfalls: MEDIUM (several platform edge cases unverifiable without live runs)

**Research date:** 2026-12-13
**Valid until:** 2027-01-12 (GitHub Actions features such as `queue: max` evolve quickly)
