# Platform Status

No secrets in this file (D-08). Scope: YouTube Shorts only (D-16).

| Item | State | Date | Evidence | Next check |
|------|-------|------|----------|------------|
| Registration country | Portugal (owner choice; YPP available) | 2026-12-01 | Owner reply | Set Studio country of residence |
| YouTube channel | DONE: "The Why Of Habits" @TheWhyOfHabits, Brand Account under owner's Google account | 2026-12-01 | Channel ID UC8ELUJFtbGggTuPdx0QBE-w | Phone-verify in Studio |
| GitHub repo + policy pages | PENDING | | | |
| GCP project | DONE: `why-of-habits-pipeline`, YouTube Data API v3 enabled | 2026-12-01 | Cloud console | |
| Google OAuth consent | PENDING | | | |
| Desktop OAuth client | DONE: `pipeline-desktop` exists (yes) | 2026-12-01 | Google Auth Platform > Clients | Owner rotates secret (see Blockers) |
| Refresh token issued | PENDING | | | Plan 05 |
| YouTube public test | PENDING | | | Plan 05 |
| Test video deleted | PENDING | | | Plan 05 |
| edge-tts from runner | PENDING | | | Plan 03 |
| 75s render benchmark | PENDING | | | Plan 03 |
| Day-8 token check | PENDING | | | Plan 05 |

## Blockers

- **OAuth client secret rotation (owner, before Plan 05):** the creation dialog's accessibility label exposed the client secret to the automation session on 2026-12-01. The owner downloads the client JSON, adds a new secret on `pipeline-desktop`, and disables the original. Next check: before Plan 05 Task 2.
