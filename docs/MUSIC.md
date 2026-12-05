# Music pack

## Provenance

- **Rule:** CC0 1.0 (public domain) only. `MusicTrackSchema` enforces `license: "CC0-1.0"`. The pack has no CC-BY tracks, no YouTube Audio Library tracks and nothing fetched at runtime.
- **Source:** Free Music Archive track pages. Each URL is the track's `sourceUrl` in `assets/music/licenses.json`.
- **Proof:** a snapshot of each track page shows the line "… is licensed under a CC0 1.0 Universal License."
  - Snapshots are in `assets/music/proof/<id>.html`; the matching `<id>.txt` records the fetch time and URL.
  - The quoted licence sentence is also stored in each track's `notes` field.
- **Artists:** 5, to spread Content ID risk.
  - HoliznaCC0 (9)
  - John Bartmann (3)
  - Monplaisir (1)
  - Komiku (1)
  - Loyalty Freak Music (1)
- **Processing:** each file is re-encoded to stereo, 48 kHz, 128 kbps.
  - It is trimmed to the first 90 s with a 2 s fade-out, and its metadata and cover art are stripped.
  - CC0 permits modification.
  - The sha256 of the processed file is recorded and checked at mix time by `verifyTrackFile`.

## Curation

- Shortlisted from 30 FMA CC0 candidates; see `assets/music/SHORTLIST.md`.
- On 2026-12-03 the owner approved the 15 recommended tracks ("approve recommended").
- Downloaded 2026-12-03 to 2026-12-05 from the owner's signed-in FMA session. On each track, FMA's CC0 notice was acknowledged ("I understand and agree").

## Content ID residual risk

A CC0 licence does not stop a third party from registering the same recording with Content ID and claiming it. Mitigations:

- The tracks come from several artists, so a single bad actor does not affect the whole pack.
- Beds are ducked under narration and kept at a low level.
- On the first Phase 3 uploads, check YouTube Studio → **Checks** for every video before it goes public.

## Blocking a claimed track

1. In `assets/music/licenses.json`, set `"blocked": true` on the claimed track and commit.
2. From then on, `pickTrack` never selects it. The other tracks, or the generated fallback bed, cover the gap.

## Adding tracks later

1. The track must be CC0 1.0. Save its page to `assets/music/proof/<id>.html` and write a `<id>.txt` with the fetch date and URL.
2. Re-encode the file:
   `ffmpeg -i in.mp3 -map 0:a:0 -vn -t 90 -af afade=t=out:st=88:d=2 -ac 2 -ar 48000 -b:a 128k -map_metadata -1 assets/music/<id>.mp3`
3. Add a manifest entry with the new file's sha256 and durationSec, `license: "CC0-1.0"` and `blocked: false`.
4. Run `pnpm vitest run packages/audio` and try a mix with `pnpm run pipeline mix --track <id>`.
