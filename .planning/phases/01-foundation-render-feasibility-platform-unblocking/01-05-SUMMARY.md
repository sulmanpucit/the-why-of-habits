---
phase: 01-foundation-render-feasibility-platform-unblocking
plan: 05
subsystem: publishing
tags: [youtube, oauth, googleapis, github-actions]
requires:
  - phase: 01-03
    provides: render-bench MP4 artifacts (run 46797009274)
  - phase: 01-04
    provides: public repo, GitHub Pages policy pages, production-mode consent screen
provides:
  - "@pe/publishers YouTube module: createYouTubeClient, uploadVideo, waitForProcessed, assertPublic, anonymousWatchOk, deleteVideo"
  - "pipeline commands yt-oauth-bootstrap, yt-test-upload, yt-token-check"
  - "dispatch-only workflows yt-test-upload.yml (artifact by run-id) and yt-token-check.yml"
  - "Live evidence that the unverified production-mode project uploads PUBLIC (not private-locked)"
affects: [phase-3-publishing]
tech-stack:
  added: []
  patterns:
    - "Render job -> artifact -> separate publish job via actions/download-artifact run-id (D-10)"
    - "Always-delete in finally after a live test upload (D-14)"
key-files:
  created:
    - packages/publishers/src/youtube/client.ts
    - packages/publishers/src/youtube/testUpload.ts
    - packages/publishers/test/testUpload.test.ts
    - apps/pipeline/src/commands/yt-oauth-bootstrap.ts
    - apps/pipeline/src/commands/yt-test-upload.ts
    - apps/pipeline/src/commands/yt-token-check.ts
    - .github/workflows/yt-test-upload.yml
    - .github/workflows/yt-token-check.yml
  modified:
    - packages/publishers/src/index.ts
    - docs/PLATFORM-STATUS.md
    - .planning/STATE.md
key-decisions:
  - "Unverified, production-mode GCP project uploads via videos.insert land PUBLIC (privacyStatus=public, uploadStatus=processed); the private-lock research conflict is resolved"
  - "Anonymous youtube.com/watch HTTP-200 probe is not a valid visibility signal (200 even for deleted IDs; non-200 from runner IPs); replace with oEmbed in Phase 3"
  - "Only one live upload was made (owner approval scope); no retry after the strict-assert FAIL"
requirements-completed: [PUB-05]
duration: ~6 min (Task 3)
completed: 2026-12-02
---

# Phase 1 Plan 05: YouTube Test Publisher and Live Public Upload Summary

A googleapis-based YouTube test publisher ran as a dispatch-only Actions job on the 45s render artifact. The upload landed `public` and `processed` on "The Why Of Habits" and was then deleted. The strict assert failed only on the anonymous watch-URL probe, and that probe has proven unreliable.

## Live test result (Task 3)

| Field | Value |
|-------|-------|
| Run | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46890197335 (conclusion: failure, exit 1 on assertOk=false) |
| Source artifact | `short-mp4-short45-c2` from render-bench run 46797009274 (not re-rendered, D-10) |
| Video id | nnDl7_y9Fx4 |
| privacyStatus | **public** |
| uploadStatus | **processed** (no rejectionReason or failureReason) |
| anonymousHttp200 | false (status code not captured; the error is swallowed by `.catch(() => false)`) |
| assertOk | false (reason: `anonymousHttp200=false` only) |
| deleted | **true** (deleteError null). Independently confirmed: oEmbed 404, playabilityStatus ERROR |
| quotaErrors | none |
| Token issue date | 2026-12-02T12:28:39Z (channel UC8ELUJFtbGggTuPdx0QBE-w) |
| Day-0 token check | PASS, run https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46890685978 (`ok:true`, channelTitle "The Why Of Habits") |
| Day-8 token check | Deferred to on/after 2026-12-10 (STATE.md Deferred Items) |
| TikTok audit | N/A (scope override D-16: YouTube only) |

**Interpretation:** The fact that matters for ROADMAP SC4 is the private-lock question, and the API evidence answers it: the video was public and processed. The anonymous probe failed for a reason unrelated to visibility. Fetching `youtube.com/watch` from a local machine returns HTTP 200 even for the now-deleted ID, so the probe cannot prove visibility. Its non-200 result on the runner most likely came from YouTube bot or consent gating of datacenter IPs. Because of the one-upload approval limit, the upload was not retried, and no STATE.md blocker was added (this is not a private-lock).

## Tasks

| Task | Name | Commit |
|------|------|--------|
| 1 | YouTube test publisher module, OAuth bootstrap, test-upload and token-check commands | 50e8e93 |
| 2 | Human mints refresh token, sets GitHub Secrets (TikTok audit dropped by D-16) | 20335d9 (docs) |
| 3a | Dispatch-only yt-test-upload and yt-token-check workflows | e6d968d |
| 3b | Live test, PLATFORM-STATUS and STATE.md updates | b5ab4b5 |

## Deviations from Plan

1. **[Scope override D-16]** All TikTok and Meta parts were skipped. There are no TikTok audit or Meta rows, and the TikTok-audit grep in the plan's verify step does not apply.
2. **[Rule 3 - Blocking/env]** The workflow uses `pnpm run pipeline` (not `pnpm pipeline`) and resolves the MP4 via `ls in/*.mp4`, so the artifact's internal path layout does not matter.
3. **[Rule 2 - Correctness]** Added `concurrency: yt-publish` to yt-test-upload.yml so two dispatches cannot upload at once.
4. **Strict assert FAIL recorded, not retried.** Two follow-ups for Phase 3 were added as a STATE.md deferred item rather than fixed now (a code change could not be re-verified without a second live upload, which was not approved): (a) replace `anonymousWatchOk` with an oEmbed check (`/oembed?url=...` returns 200 for public videos and 401/404 otherwise); (b) record the HTTP status instead of swallowing it.

## Deferred Items

- Day-8 refresh-token survival: `gh workflow run yt-token-check.yml` on or after 2026-12-10. SC4 is not fully verified until this passes.
- Replace the anonymous watch-URL probe with oEmbed (Phase 3 publisher).
- Owner: glance at the Studio content list to confirm the channel is empty (human-check from the plan).

## Threat Flags

None beyond the plan's threat model. Both workflows are dispatch-only, secrets are passed only as step env, and the logs show only masked values and the result JSON.

## Self-Check: PASSED

- FOUND: .github/workflows/yt-test-upload.yml, .github/workflows/yt-token-check.yml, docs/PLATFORM-STATUS.md
- FOUND commits: 50e8e93, 20335d9, e6d968d, b5ab4b5
- Secret scan clean; no `GOCSPX-|1//0|ya29.` in docs or STATE.md
