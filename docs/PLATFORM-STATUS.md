# Platform Status

No secrets in this file (D-08). Scope: YouTube Shorts only (D-16).

| Item | State | Date | Evidence | Next check |
|------|-------|------|----------|------------|
| Registration country | Portugal (owner choice; YPP available) | 2026-12-01 | Owner reply | Set Studio country of residence |
| YouTube channel | DONE: "The Why Of Habits" @TheWhyOfHabits, Brand Account under owner's Google account | 2026-12-01 | Channel ID UC8ELUJFtbGggTuPdx0QBE-w | Phone-verify in Studio |
| GitHub repo + policy pages | DONE: public `sulmanpucit/the-why-of-habits`; Pages serves home, privacy, terms (HTTP 200) | 2026-12-01 | https://sulmanpucit.github.io/the-why-of-habits/ | |
| GCP project | DONE: `why-of-habits-pipeline`, YouTube Data API v3 enabled | 2026-12-01 | Cloud console | |
| Google OAuth consent | In production (External, unverified, 0/100 user cap); scopes youtube.upload + youtube; authorized domain sulmanpucit.github.io | 2026-12-01 | Google Auth Platform > Audience | Unverified-app screen expected at token mint (Plan 05) |
| Desktop OAuth client | DONE: `pipeline-desktop` exists (yes) | 2026-12-01 | Google Auth Platform > Clients | Owner rotates secret (see Blockers) |
| Refresh token issued | PENDING | | | Plan 05 |
| YouTube public test | PENDING | | | Plan 05 |
| Test video deleted | PENDING | | | Plan 05 |
| edge-tts from runner | PASS 9/9 attempts over 3 runs; D-07 NOT TRIGGERED | 2026-12-02 | docs/BENCHMARK.md | Re-check in daily runs |
| 75s render benchmark | PASS: 79-137 s render, ~3.5 GB peak (23%) on 4 vCPU runner | 2026-12-02 | docs/BENCHMARK.md, run 46797009274 | |
| Day-8 token check | PENDING | | | Plan 05 |

## Blockers

- **OAuth client secret rotation (owner, before Plan 05):** the creation dialog's accessibility label exposed the client secret to the automation session on 2026-12-01. The owner downloads the client JSON, adds a new secret on `pipeline-desktop`, and disables the original. Next check: before Plan 05 Task 2.
