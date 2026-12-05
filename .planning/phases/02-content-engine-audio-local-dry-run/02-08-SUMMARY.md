---
phase: 02-content-engine-audio-local-dry-run
plan: 08
status: complete
completed: 2026-12-05
---

# 02-08 Summary: CC0 music pack

## Result
15 CC0 lo-fi tracks from 5 artists are committed, manifested and hash-verified.
- HoliznaCC0: 9
- John Bartmann: 3
- Monplaisir, Komiku and Loyalty Freak Music: 1 each

## What was done
- **Task 1:** shortlisted 30 Free Music Archive (FMA) CC0 candidates and recommended 15 (`assets/music/SHORTLIST.md`).
- **Task 2:** the owner approved the recommended 15 on 2026-12-03.
  - FMA requires sign-in to download. The owner downloaded track 1.
  - The other 14 were downloaded on 2026-12-05 through Claude in Chrome, from the owner's signed-in FMA session and with the owner's explicit go-ahead.
- **Task 3:**
  - Each track was re-encoded to stereo, 48 kHz, 128 kbps, trimmed to 90 s with a 2 s fade, and stripped of metadata and cover art. The pack totals 21 MB.
  - `licenses.json` was written and validated with MusicManifestSchema.
  - `incoming/` was removed.
  - `docs/MUSIC.md` was written, and the Content ID line was added to STATE.

## Verification
- **verifyTrackFile:** sha-ok and proof-ok for all 15 tracks.
- **`pipeline mix --track holizna-bubbles`:** -14.2 LUFS and -1.6 dBTP, inside the targets (-15 to -13 LUFS, at most -1.0 dBTP).
- **Full suite:** 516 passed, 1 skipped.

## Deviations
- **Proof format:** proofs are HTML page snapshots (`proof/<id>.html` plus a `.txt` with the fetch time and URL), not PDFs. Each snapshot contains "CC0 1.0 Universal", and the `proof` paths point at the `.html` files.
- **Downloads:** after the owner signed in, downloads went through FMA's direct `/track/<slug>/download/` URL. That is the same link the "I understand and agree" button on the CC0 notice opens.
- **Test update:** `packages/audio/test/music.test.ts` used to assert an empty manifest. It now asserts at least 12 CC0 tracks, each with a matching sha256.
