# Platform Status

No secrets in this file (D-08). Scope: YouTube Shorts only (D-16).

| Item | State | Date | Evidence | Next check |
|------|-------|------|----------|------------|
| Registration country | Portugal (owner choice; YPP available) | 2026-12-01 | Owner reply | Set Studio country of residence |
| YouTube channel | DONE: "The Why Of Habits" @TheWhyOfHabits, Brand Account under owner's Google account | 2026-12-01 | Channel ID UC8ELUJFtbGggTuPdx0QBE-w | Phone-verify in Studio |
| GitHub repo + policy pages | DONE: public `sulmanpucit/the-why-of-habits`; Pages serves home, privacy, terms (HTTP 200) | 2026-12-01 | https://sulmanpucit.github.io/the-why-of-habits/ | |
| GCP project | DONE: `why-of-habits-pipeline`, YouTube Data API v3 enabled | 2026-12-01 | Cloud console | |
| Google OAuth consent | In production (External, unverified, 0/100 user cap); scopes youtube.upload + youtube; authorized domain sulmanpucit.github.io | 2026-12-01 | Google Auth Platform > Audience | Unverified-app screen expected at token mint (Plan 05) |
| Desktop OAuth client | DONE: `pipeline-desktop`; secret rotated 2026-12-02 (exposed original disabled) | 2026-12-02 | Google Auth Platform > Clients | Delete the disabled original secret |
| Refresh token issued | DONE: minted for "The Why Of Habits" (UC8ELUJFtbGggTuPdx0QBE-w); YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN set as repo secrets | 2026-12-02 (12:28 UTC) | `gh secret list` | Day-8 check on 2026-12-10 |
| YouTube public test | FAIL (strict assert) / API PASS: video nnDl7_y9Fx4 uploaded via API from the render-bench artifact `short-mp4-short45-c2` (run 46797009274); API reported privacyStatus=public, uploadStatus=processed, no rejection or failure reason, so NOT private-locked (private-lock conflict resolved: unverified production project uploads public). Anonymous watch-URL probe from the runner was not 200 (anonymousHttp200=false, status not captured), so assertOk=false. Probe is unreliable: youtube.com/watch returns 200 even for deleted IDs. Quota errors: none | 2026-12-02 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46890197335 (yt-test-result artifact) | DONE: oEmbed + API privacyStatus check in verify.yml (03-08) |
| Test video deleted | YES: nnDl7_y9Fx4 deleted via API (deleted=true, deleteError=null); independently confirmed: oEmbed 404, playabilityStatus ERROR | 2026-12-02 | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46890197335 | Owner: glance at Studio content list |
| edge-tts from runner | PASS 9/9 attempts over 3 runs; D-07 NOT TRIGGERED | 2026-12-02 | docs/BENCHMARK.md | Re-check in daily runs |
| 75s render benchmark | PASS: 79-137 s render, ~3.5 GB peak (23%) on 4 vCPU runner | 2026-12-02 | docs/BENCHMARK.md, run 46797009274 | |
| Day-8 token check | PENDING: run `gh workflow run yt-token-check.yml` on or after 2026-12-10. Day-0 baseline PASS (ok=true, channel "The Why Of Habits") | 2026-12-02 (baseline) | https://github.com/sulmanpucit/the-why-of-habits/actions/runs/46890685978 | 2026-12-10 |
| healthchecks.io dead-man's switch | DONE: check 'the-why-of-habits daily', period 1 day, grace 2 h, email on; ping URL stored as secret HC_PING_URL (D-13) | 2026-12-14 | `gh secret list` | first successful daily ping (plan 03-08) |
| GitHub Environments | youtube-review (owner reviewer, self-review allowed, main only) and youtube-auto (no reviewers, main only) | 2026-12-14 | `gh api repos/sulmanpucit/the-why-of-habits/environments` | |
| Repo variables | PUBLISH_MODE=live, REVIEW_GATE=on | 2026-12-15 | `gh variable list` | Flip REVIEW_GATE off at ramp stage 3 |
| Telegram review bot | PENDING owner setup (BotFather bot, TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID secrets) | 2026-12-15 | docs/DRY-RUN.md "Telegram setup" | first review message on a cleared render |
| State branch | Created; D-08 three topics parked | 2026-12-14 | branch `state` | |

## Go-live ramp (D-11)

| Stage | State | Start | Evidence |
|-------|-------|-------|----------|
| Stage 1: dry x3 scheduled days | SKIPPED (owner decision 2026-12-15) | 2026-12-14 | Owner chose on 2026-12-15 to skip the 3-day dry ramp. First dispatched dry run (slot 2026-12-13): https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49191795145 (dry-complete); verify.yml: https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49192444762. Earlier same-day dispatch https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49190692040 exhausted 3 topics at the fact gate (design behavior). Scheduled days not yet counted. |
| Stage 2: gated live, ~7 videos | IN PROGRESS | 2026-12-15 | PUBLISH_MODE=live set 2026-12-15 with REVIEW_GATE=on; first live run dispatched manually: https://github.com/sulmanpucit/the-why-of-habits/actions/runs/49441453330 |
| Stage 3: hands-off, gate off | PENDING | | |

Schedule triggers: on 2026-12-14 scheduled triggers never fired (0 schedule events for daily.yml and verify.yml). Both workflows were disabled and re-enabled on 2026-12-15 to re-register the crons. PENDING confirmation by the first schedule event.
