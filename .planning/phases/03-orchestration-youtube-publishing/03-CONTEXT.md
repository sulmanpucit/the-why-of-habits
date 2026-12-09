# Phase 3: Orchestration & YouTube Publishing - Context

**Gathered:** 2026-12-09
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase wraps the existing Phase 2 dry-run pipeline in a daily GitHub Actions schedule that uploads to YouTube Shorts for real. The pipeline covers topic, script, fact-check, voice, render, QA and metadata.

- The schedule has a backup cron and a concurrency group.
- The publish is idempotent, so a re-run never double-posts.
- State lives on a `state` branch.
- Failures are reported in a single GitHub issue.
- Token health is checked on every run, and an external dead-man's switch catches missed runs.
- A review-gate switch pauses publishing until the owner approves.
- Requirements: PUB-01, OPS-01 to OPS-07.

Out of scope:
- Weekly topic proposals (TOPIC-04) and the performance CSV (OPS-09) are Phase 4.
- Instagram, TikTok and other platforms are excluded (D-16 from Phase 1).

</domain>

<decisions>
## Implementation Decisions

### Post time & upload settings
- **D-01: Run early, release in the US evening via `publishAt`.**
  - The daily run starts at about 06:00 UTC. The backup cron starts a few hours later and only acts if today's slot has no completed receipt.
  - The upload is made with `privacyStatus: private` and `publishAt` set to about 23:00 UTC, which is 6pm US Eastern.
  - Cron lateness and retries therefore never move the release time.
  - The exact minutes are Claude's discretion.
- **D-02: `status.containsSyntheticMedia = true` on every video.**
  - This applies to both voices: Brian on ElevenLabs and the edge Ryan fallback.
  - Disclosure is always on, for monetization and policy safety.
- **D-03: Upload defaults.**
  - categoryId 27 (Education)
  - `selfDeclaredMadeForKids=false`
  - `notifySubscribers=true`
  - comments on
  - `defaultLanguage` and `defaultAudioLanguage` set to `en`
  - Title, description and hashtags come from the Phase 2 metadata stage (META-01) unchanged.
- **D-04: PUB-01 "actually public" is checked in two steps.**
  - **The upload run** asserts the upload was accepted. That means `uploadStatus` is processed or uploaded, there is no `rejectionReason` or `failureReason`, `privacyStatus` is private, and `publishAt` is set as requested.
  - **A separate verify workflow** runs at about 23:30 UTC, after the release. It confirms the video is public through the API and the oEmbed endpoint (oEmbed 200). It records the result in the ledger and alerts if the video is not public.
  - The Phase 1 anonymous watch-URL probe is replaced by oEmbed. It was unreliable because the watch page returns 200 even for deleted video IDs.

### Bad-day behavior
- **D-05: A failed topic rolls over to the next one, up to 3 topics per day.**
  - This applies when a topic fails closed in the script, fact-check, similarity, variation or QA stages (exit 10, 11 or 12).
  - The same run moves to the next auto-selectable queued topic, with at most 3 topics per run.
  - The existing failure recording still applies: failed attempts, the 3-day cooldown, parking after repeated failures, and hard-rejects marked as rejected.
  - A failure alert fires only when all 3 topics fail, or on a non-topic failure (exit 13 voices or exit 14 config). Exit 13 and 14 stop immediately with no rollover, because another topic would not help.
- **D-06: A failed upload retries the publish job only, never re-rendering.**
  - The rendered MP4 and metadata survive as a workflow artifact (D-10 from Phase 1).
  - The publish job retries with backoff within the run.
  - The backup cron can retry publish only, from the saved artifact.
  - Every retry first reconciles: it checks the ledger and its `attempting` marker, and queries the channel's recent uploads for a matching title or tag, before uploading. This is how OPS-03 is met.
  - Retries are bounded.
- **D-07: A low-backlog warning opens an issue below 14 usable queued topics.**
  - Usable means queued, not parked, and not cooling down.
  - The warning is separate from the failure issue and is never duplicated.
  - Exit 15 (no topic) is still a hard failure.
- **D-08: Three known weak topics are parked before go-live.**
  - The topics are `talk-to-pets-like-people`, `pushing-your-chair-in` and `never-post-photos`.
  - Parked topics are never picked automatically.
  - Re-sourcing them is a separate quick task, not Phase 3.

### Review gate & go-live
- **D-09: The review gate uses a GitHub Environment approval.**
  - The publish job targets a GitHub Environment (for example `youtube-review`) with the owner as a required reviewer.
  - The gate is switched by a repo variable (for example `REVIEW_GATE=on|off`), which routes the publish job to the gated environment or the ungated one.
  - The owner gets GitHub's email, can download and watch the MP4 artifact, then clicks Approve.
  - Gate OFF is the default after the ramp (OPS-07).
- **D-10: Late or missing approvals.**
  - An approval that lands after today's 23:00 UTC slot schedules the video for the next 23:00 UTC slot with no video. Two videos never release on the same day.
  - A pending approval expires after 3 days. It is auto-rejected or cancelled, nothing is published, and the topic goes back to the queue, not counted as a failure.
  - The MP4 artifact's retention must cover the 3-day window.
- **D-11: The go-live ramp has three stages.**
  1. The real scheduled workflow runs in dry-run mode for **3 consecutive days**. These runs include state-branch commits, alerts and the healthcheck ping, but no upload.
  2. The pipeline goes live with **the review gate ON for about 7 videos**, and the owner watches each one.
  3. The gate is switched OFF and the pipeline runs hands-off.
  The ramp state is recorded in `docs/PLATFORM-STATUS.md` or the run docs.
- **D-12: The gate is only switched manually in v1.**
  - Nothing flips the gate ON automatically.
  - Auto-tripping on a rejected or removed video or a Content ID claim is deferred to Phase 4.

### Alerts & dead-man's switch
- **D-13: The dead-man's switch is healthchecks.io on the free tier (OPS-06).**
  - Every successful daily run pings `HC_PING_URL`, a GitHub Secret.
  - The check period and grace together are about 26 hours.
  - healthchecks.io emails the owner when a ping is missed. Because it is independent of GitHub, it also catches the 60-day schedule auto-disable.
  - The owner does a one-time signup, a manual step done one at a time.
  - No extra keep-alive is planned. The researcher should verify whether `state`-branch commits count as repo activity for the 60-day rule. If they do not, the dead-man alert is the safety net.
- **D-14: Alerts go to the GitHub issue and to healthchecks.io's `/fail` endpoint (OPS-04).**
  - A failure opens or updates one labelled issue with the run log link and the exit-code name, and comments on it if it is already open.
  - The run also pings `HC_PING_URL/fail`, which gives a second email channel outside GitHub.
  - The issue is closed automatically on the next fully successful run.
  - Retries are bounded everywhere.
- **D-15: Token health is checked first on every run (OPS-05).**
  - The first job step refreshes the access token and reads the channel, before any spend on Sonnet, fal or render.
  - On `invalid_grant` or a similar error, the run fails fast and opens a "YouTube token dead" issue. The issue includes re-mint instructions that point to `yt-oauth-bootstrap` and the secret names.
  - The token's mint date is tracked, and a reminder issue opens at 150 days as a safety net against the 6-month-unused or policy expiry.
  - The consent screen is "In production", so there is no 7-day expiry.
- **D-16: Only problems are reported.**
  - A healthy run sends no email or comment.
  - The run summary goes to the Actions job summary and the `state` branch run manifest.

### Claude's Discretion
- Exact cron minutes, the backup cron time, and the verify-workflow time.
- The workflow and job split, as long as render and publish stay separate jobs with an artifact handoff.
- The ledger, receipt and manifest schema, and the layout of `runs/YYYY-MM-DD/manifest.json`.
- How `data/` moves to the `state` branch, including the checkout and worktree mechanics and how `--state-dir` points at it.
- Retry counts and backoff values.
- The issue label names, and the wording of the issue body.
- Whether the upload uses `googleapis` or raw resumable `fetch`.
- The 3-day pending-approval expiry mechanism, for example a scheduled sweeper or the environment wait timer.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope & requirements
- `.planning/ROADMAP.md` §"Phase 3: Orchestration & YouTube Publishing": the goal and the 5 success criteria
- `.planning/REQUIREMENTS.md`: PUB-01 and OPS-01 to OPS-07 wording
- `.planning/PROJECT.md`: constraints (free tier, public repo) and Key Decisions

### Architecture & pitfalls research
- `.planning/research/ARCHITECTURE.md`: Pattern 3 (publish ledger, per-platform receipts, reconcile-before-retry), the state branch layout, and alerting
- `.planning/research/PITFALLS.md`: Pitfall 1 (inauthentic content and review gate), Pitfall 2 (unverified projects publish privately), Pitfall 3 (silent OAuth expiry)
- `.planning/research/FEATURES.md`: run-state ledger, review gate, and idempotent publish

### Prior phase decisions & evidence
- `.planning/phases/01-foundation-render-feasibility-platform-unblocking/01-CONTEXT.md`: D-08 (public repo, secrets only), D-10 (render and publish as two jobs with an artifact handoff), D-14 and D-16
- `.planning/phases/02-content-engine-audio-local-dry-run/02-CONTEXT.md`: D-06 and D-07 (voice fallback still publishes, voice recorded), and D-14 (the "General psychology, not medical advice." line)
- `docs/PLATFORM-STATUS.md`: OAuth and token state, the test-upload evidence, and the oEmbed swap note
- `docs/DRY-RUN.md`: the dry-run command, exit codes 0 and 10 to 15, failure semantics, and the weak-topic list
- `docs/BENCHMARK.md`: runner render times and memory

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/pipeline/src/dryrun/run.ts`, `stages/`, `artifacts.ts`, `context.ts`: the full dry-run orchestration and the run directory. Live mode adds publish on top. The dry-run code must keep no publisher import.
- `apps/pipeline/src/commands/yt-test-upload.ts` and `packages/publishers/src/youtube/{client,testUpload}.ts`: the OAuth client and the upload, assert and delete flow. Reuse the client, replace the watch-URL probe with oEmbed, and drop the delete.
- `apps/pipeline/src/commands/yt-token-check.ts` and `.github/workflows/yt-token-check.yml`: the token refresh plus channel read. This becomes the first step of every run (D-15).
- `apps/pipeline/src/commands/yt-oauth-bootstrap.ts`: re-mint path, referenced in the token-dead issue.
- `packages/state/src/store.ts` (`FileStateStore`, `StateStore` interface) and `select.ts` (`FAILURE_COOLDOWN_DAYS=3`, parking): topic, history and failure state. Extend it with the ledger and receipts.
- `.github/workflows/render-bench.yml` and `yt-test-upload.yml`: existing patterns for setup, apt deps, artifact upload and download, and the `yt-publish` concurrency group.

### Established Patterns
- The pnpm monorepo has `@pe/core` zod schemas for every persisted file. New ledger and manifest files get zod schemas too.
- Exit-code contract 0 and 10 to 15. New publish and ops failures should add named codes rather than reuse them.
- Secrets come only from GitHub Secrets: `ANTHROPIC_API_KEY`, `FAL_KEY`, `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`, and the new `HC_PING_URL`.
- Actions run on Node 22 with pnpm, and the action majors are v6 or v7 as in the existing workflows.

### Integration Points
- State currently lives in `data/` on `main` (topics.json, history.json, citation-cache.json, myth-denylist.json). OPS-02 moves the run state to the `state` branch. The static denylist may stay on `main`.
- The workflow's `contents: write` permission covers state commits, and `issues: write` covers alerts.

</code_context>

<specifics>
## Specific Ideas

- Release slot is about 23:00 UTC, which is 6pm US Eastern, the target audience time.
- The owner prefers to hear about problems only, with silence meaning healthy.
- The owner wants to watch the first ~7 live videos through the gate before going hands-off.
- Manual setup steps, such as the healthchecks.io signup, adding the `HC_PING_URL` secret, creating the GitHub Environment and setting the reviewer, are given one at a time and wait for "done" (owner feedback).

</specifics>

<deferred>
## Deferred Ideas

- Auto-tripping the review gate on a rejected or removed video, a Content ID claim or a failed public check belongs in Phase 4 hardening.
- Re-sourcing the 3 weak topics (pets, chair, never-post-photos) is a separate quick task.
- A daily "published" digest comment was declined (D-16). It could come back with the Phase 4 performance log.
- A phone push channel (ntfy or Telegram) was declined for v1.

</deferred>

---

*Phase: 03-orchestration-youtube-publishing*
*Context gathered: 2026-12-09*
