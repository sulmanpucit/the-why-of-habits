---
quick_id: 261222-ugl
status: complete
completed: 2026-12-22
subsystem: video (prototypes only)
tags: [remotion, prototype, conversation-format, sticker-pop]
key-files:
  created:
    - prototypes/conversation/make-audio.ts
    - packages/video/src/proto/data.ts
    - packages/video/src/proto/Prototypes.tsx
    - packages/video/src/proto/DuoReel.tsx
    - packages/video/src/proto/ChatReel.tsx
    - packages/video/src/proto/PodcastReel.tsx
    - packages/video/src/proto/sticker/{Bean,Ghost,Paper,Sticker}.tsx
    - packages/video/src/proto/sticker/{fonts,motion,palette}.ts
  modified:
    - packages/video/src/Root.tsx (adds <PrototypeCompositions/>, a <Folder name="Prototypes">)
    - .gitignore (packages/video/public/proto/)
---

# Quick 261222-ugl: Conversation-format sample reels

Three ~43-44 s 1080x1920 sample reels of a two-voice dialogue (Mia asks, Leo explains) for
"Why do people ghost instead of saying goodbye?", all in the "Sticker Pop" look taken from the
owner's smarterwithsalman-2027 SVG: off-white paper, seeded paint splatter, 10 px black outlines,
white halo, hard offset black shadow, darker inner shade, white gloss streaks, Baloo 2 800.
There is no neon, glow, blur or grid. Short.tsx, NeonShort, the core schemas and the daily pipeline are unchanged.

## Reels

| Comp id | File | Duration | What it shows |
|---|---|---|---|
| ProtoDuo | duo.mp4 | 43.4 s | Two original bean characters on a lime sticker rug. Mouths follow each voice's loudness, they blink on a seeded schedule, the listener nods on the other's sentence beats, the speaker leans in and gestures on a spring, and each word gives a squash-and-stretch kick. A comic bubble with a karaoke active-word pill, fact cards ("2019 study / 99 young adults", "2018 study / destiny beliefs", and others) that pop in with splatter bursts, and a ghost sticker that vanishes on "vanishing". |
| ProtoChat | chat.mp4 | 44.0 s | A pink sticker phone tilted 2 degrees. Typing dots appear, then bubbles spring in as they are voiced, with the active word highlighted. The thread scrolls, and reaction stickers land on bubbles (a sheet ghost, SVG eyeballs on "Who even does that?", a "?!"). Lime SOURCE chips name LeFebvre et al., 2019 and Freedman et al., 2018. For the ending joke, a pink "Seen" tag appears, Leo starts typing and vanishes as a ghost, and the header switches to "Leo: last seen just now". |
| ProtoPodcast | podcast.mp4 | 43.4 s | Split screen: Leo's blue card on top and Mia's orange card below, each host at a sticker mic. The speaking card lifts with a pink halo and a blinking REC dot. Waveform bars follow the speaker's loudness envelope, a kinetic caption pops word by word in the centre seam, and a lime "CLIP" title pill sits at the top. |

Render: `cd packages/video && ../render/node_modules/.bin/remotion render src/index.ts <CompId> out.mp4 --public-dir=public --concurrency=2`
(run `PE_PYTHON=<repo>/.venv/bin/python pnpm tsx prototypes/conversation/make-audio.ts` first).

## Dialogue (claims only from the fact-checked 2026-12-18 script; sources LeFebvre et al. 2019, Freedman et al. 2018)

1. MIA: Why do people ghost instead of saying goodbye?
2. LEO: Ghosting means ending things by cutting off all contact.
3. MIA: Just vanishing? Who even does that?
4. LEO: One study asked ninety-nine young adults. Most had been on both sides.
5. MIA: Both sides? Then why not just talk?
6. LEO: Psychologists think a quiet exit can feel easier than talking.
7. MIA: But why are some people fine with it?
8. LEO: One study looked at destiny beliefs. People with strong ones felt more positive toward ghosting.
9. MIA: And people with growth beliefs?
10. LEO: The opposite. To them, ghosting seemed less acceptable.
11. MIA: So beliefs about love shape how people leave?
12. LEO: Psychologists think so. Which is why we keep asking...
13. MIA: Why do people ghost instead of saying goodbye?

Voices: edge-tts en-US-AvaNeural (Mia) and en-GB-RyanNeural (Leo) at +8%. Lines are trimmed to their
spoken words and joined with 250 ms gaps after a 300 ms lead-in, then mixed under the seeded `generateBed` with
`mixNarrationWithMusic` (-14 LUFS). Total audio is 42.3 s.

## Deviations

- **13 lines instead of ~9.** The first cut, with one 9 s Leo line, felt like a monologue, so it was split with a short Mia
  interjection ("And people with growth beliefs?"). Each line is short, and the total is still 42.3 s, inside 30-45 s.
- **Waveform without `@remotion/media-utils`.** The package is not a dependency of `@pe/video`, so I added none.
  make-audio.ts bakes a per-frame RMS envelope per speaker into dialogue.json, and it drives both the
  mouths and the podcast waveform. It is deterministic and exactly in sync, and the lockfile is unchanged.
- **Skill tool unavailable in this agent.** I read the remotion-best-practices skill (markup and audio-visualization
  references) from the plugin cache instead.
- The fact-card wording ("quiet exit = easier", "destiny beliefs", "the opposite") paraphrases the same
  fact-checked claims and adds no new facts.

## Verification

- ffprobe on every reel: 1080x1920, h264 + aac, 43-44 s.
- I checked stills from each reel. Text stays inside SAFE_ZONE (x 60..960, y 210..1600). Mouths are open only while that
  speaker's envelope is active, and they close in sentence gaps. Bubbles and captions match the audio timings.
- `pnpm vitest run`: 693 passed, 1 skipped. `check-no-unseeded-random.sh`: PASS. `secret-scan.sh`: PASS.
- The audio and MP4s are not committed: public/proto is gitignored, and the MP4s are in the session scratchpad.

## Commits

- 7cda054 feat(quick-261222-ugl): conversation-format sample reels (Sticker Pop)

MP4s (not committed): /private/tmp/claude-501/-Applications-MAMP-htdocs-psychology-explained/3a6d50f5-4181-4f89-b1b5-877c829cd4b0/scratchpad/reels/{duo,chat,podcast}.mp4

## Not done

- Reel 4 (AI avatars) was not rendered. It needs a paid HeyGen account, as the plan says.
