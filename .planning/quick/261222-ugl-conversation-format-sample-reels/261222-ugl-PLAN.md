---
quick_id: 261222-ugl
type: quick
autonomous: true
---

# Conversation-format sample reels (prototypes)

## Context
The owner dislikes the current format, which is caption text on top, one neon line icon animating below, and a single narrator. They want to see a **two-person conversation** (one asks, the other answers) and to compare the formats as real reels before we change the pipeline. Constraints: **no neon look**; be creative; take colour ideas from `/Users/salmanaslam/Downloads/smarterwithsalman-2027.svg`. That graphic is a bubbly graffiti "sticker" style with:
- thick black outlines
- a white offset halo
- glossy highlight streaks
- paint-splatter dots on white
- colours: sky blue `#1E9BEA`, orange `#FF8A1F`, lime `#7ED321`, hot pink `#F0147C`, with darker shades `#0B6FB8 #D9620A #4E9A10 #B00A5A`, plus black and white

The result is sample reels only. Nothing goes live, and the production `Short` composition and the daily pipeline stay unchanged. After the owner picks a format, a separate GSD phase converts the real pipeline: two-speaker script schema, per-speaker TTS, lint and fact-check wording.

## What gets made
All the samples use the same ~35-40 s dialogue, so the formats compare like for like. The dialogue is the published 18 Dec topic, "Why do people ghost instead of saying goodbye?", rewritten as about 9 lines between:
- **Mia** (asker, curious, orange): voice `en-US-AvaNeural`
- **Leo** (explainer, calm, blue): voice `en-GB-RyanNeural`

It reuses only the claims and hedges that already passed fact-check in that script (LeFebvre 2019, Freedman 2018: "psychologists think beliefs about love shape how people leave"). It adds no new facts. Its opening line is the title question and its last line loops back to it, as the current format rules require.

**Look: "Sticker Pop"** (shared by all reels, from the SVG). Off-white paper `#FFF9F0`, seeded splatter dots in the four colours, 10-14 px black outlines with a white halo, gloss streaks on shapes. Text is a chunky rounded face (Google Fonts "Baloo 2" 800 or "Fredoka" 700, loaded via `@remotion/google-fonts`). No glow and no grid.

1. **Reel 1: Cartoon duo.** Two original bean-shaped sticker characters: Mia is orange, Leo is blue, each with a black outline and gloss.
   - The speaker's mouth opens and closes from word timings. Both blink (adapting the `lid()` interpolation from `packages/video/src/beats/symbols.tsx`). The listener nods. The speaker leans in with a spring.
   - The current line appears in a comic speech bubble above the speaker, with the active word highlighted.
   - For key facts, a sticker card ("2018 study", "beliefs about love") pops in between them with a little bounce, and lime and pink splatter bursts mark transitions.
2. **Reel 2: Text-message chat.** A stylised phone, drawn as a sticker with a thick outline and tilted 2°.
   - Typing dots, then each bubble springs in as it is voiced: Mia's are orange on the left, Leo's are blue on the right, and the active word is bolded.
   - Reaction stickers ("👀" drawn as SVG, not emoji, plus "?!") and a pink "Seen" tag joke about ghosting.
   - The thread scrolls up as messages arrive.
3. **Reel 3: Podcast split-screen.** The top half is a blue card for Leo and the bottom half an orange card for Mia, each showing that character's head and shoulders (reused from Reel 1).
   - The speaker's card lifts and gets a pink outline. Waveform bars come from `visualizeAudio`, which is deterministic.
   - A big kinetic caption in the centre seam pops word by word, and the episode title sits on a lime pill like a "clip" label.
4. **Reel 4: AI avatars.** Not rendered. It needs a paid HeyGen account (~$30+/month) and is the most "AI" look. I'll mention it in the hand-off and only build it if the owner asks.

## How (implementation)
Run it through `/gsd-quick` (repo rule) with the `remotion:remotion-best-practices` skill loaded.

- **Audio** (`prototypes/conversation/make-audio.ts`, run with `pnpm tsx`):
  - For each line, call the existing `EdgeTtsProvider` in `packages/audio/src/edgeTts.ts` with that speaker's voice. It returns word timings via `edgeWordsToTimings`.
  - Join the clips with a 250 ms gap using ffmpeg's concat, shifting each line's word timings by the running offset.
  - Add a quiet bed via `generateBed` + `mixNarrationWithMusic` from `packages/audio/src/mix.ts`.
  - Write `public/proto/ghosting/dialogue.m4a` and `dialogue.json` (`lines[{speaker, text, startMs, endMs, words[]}]`).
  - It runs locally with `.venv/bin/edge-tts` and needs no secrets. Edge voices are fine for format comparison; production would use ElevenLabs with two voices.
- **Video**: new folder `packages/video/src/proto/`:
  - `sticker/` holds shared primitives: `Paper`, `Splatter` (seeded via the existing `random()`), `StickerShape` (outline, halo, gloss), `Bean` character (mouth driven by the active word, blink, nod), and fonts.
  - Plus `DuoReel.tsx`, `ChatReel.tsx` and `PodcastReel.tsx`, registered in `Root.tsx` as three new compositions in a `Prototypes` folder. They are 1080x1920 at 30 fps and their duration comes from `dialogue.json`.
  - Keep text inside `SAFE_ZONE` (`packages/core/src/tokens.ts`). Use no `Math.random` (`scripts/check-no-unseeded-random.sh` must pass).
  - Don't touch `Short.tsx`, `NeonShort` or the core schemas.
- **Render**: run `npx remotion render <Comp> out/proto/<name>.mp4 --concurrency=2` for each reel, then grab 3 stills per reel to check layout.
- **Deliver**: open all three MP4s in Chrome for the owner. Commit the prototype code through GSD, but leave the MP4s uncommitted (`out/` is gitignored).

## Verification
- `pnpm vitest run` stays green (693 passing), and `bash scripts/check-no-unseeded-random.sh` and `bash scripts/secret-scan.sh` pass.
- Each MP4 is checked with ffprobe: 1080x1920, h264, aac, and 30-45 s long.
- Look at the stills: no text in the Shorts UI zones, the speaker's mouth only moves while that voice is talking, captions and bubbles match the audio, and no neon, glow or grid.
- Owner watches all three and picks one; that pick feeds the follow-up GSD phase.
