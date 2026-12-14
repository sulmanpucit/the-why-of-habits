# State branch

This branch is public run state. It is written only by GitHub Actions (daily, verify and sweep jobs).

- It holds no media (no MP4, audio or images) and no secrets.
- `data/` on `main` is the test and local seed; this branch is the source of truth for live runs.
- Layout: `topics.json`, `history.json`, `ops.json`, `runs/<date>/manifest.json`, `ledger/<date>.json`.
