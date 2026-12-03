# Phase 2: Content Engine & Audio (Local Dry Run) - Context

**Gathered:** 2026-12-02
**Status:** Ready for planning. Topic backlog is pending owner review of the draft; see D-11.

<domain>
## Phase Boundary

One dry-run command takes the next backlog topic and produces a finished ~45s YouTube Short plus its metadata, without publishing. Along the way, the script is fact-checked, the video is visibly varied from recent ones, it is narrated and set to music, and it passes QA. The video is built from 3D clay scenes with the Phase 1 caption and callout overlays on top. Publishing and orchestration stay in Phase 3.

</domain>

<decisions>
## Implementation Decisions

### Visual direction (REVISED 2026-12-03, supersedes the clay 3D decisions)
- **D-01 (revised): Neon 2D motion-graphics "beats", 100% Remotion.** The owner rejected the clay 3D slice on 2026-12-02 ("hate it. everything... Feels like a short clip playing in loop with no scene changes"). They then said "Use remotion all the way. But make sure we are following the scene", and picked **neon** from spike 001 (`.planning/spikes/001-motion-beats/`; samples in `out/spike-motion/`).
  - The style is "Midnight Glow": glowing cyan line art (#7FE7FF) with a magenta accent (#FF4FD8) and a lime secondary (#B8FF5C), on a navy radial gradient with a faint drifting grid. Strokes draw on, elements fade and zoom in, and the font is Space Grotesk.
  - AI images, AI video and stock footage are all out.
- **D-02 (revised): One visual beat per sentence.** The visual changes about every 2–4 s. The spike had 16 beats in 50 s. Every beat shows what that sentence says, and no beat may run longer than about 5 s.
- **D-03 (revised): Visuals come from a library of parameterised beat types.**
  - Spike examples: object action (chair slides in), crossed-out symbol, blink or eye, kinetic word, counter, chain reaction (dominoes), people group, copy (adult to child), grid fill, icon pulse, closing ring, progress bar, notification badge, A-to-B transform, timeline, toggle switch.
  - The script LLM picks a beat type and its parameters for each sentence. Parameters cover the icon or object, the numbers and short labels.
  - VAR-01 is met through beat-type mix, ordering and accent use, not through palettes.
  - The clay 3D kit from 02-04 is not used. It is left in the code only as dead fallback until it is removed.
- **D-04 (revised): The palette is fixed to neon.** Neon is the brand look, so the palette no longer rotates. Captions are white with a cyan glow, and inactive words are dim slate (#5D6894). The QA contrast check still applies.
- **D-05: Renders must still fit the runner** (unchanged). The 50 s neon sample rendered in 245 s locally at concurrency 4, and the Phase 1 limits still apply. The determinism contract still holds. Avoid heavy SVG filters such as feTurbulence grain: the paper variant took 690 s.

### Voice
- **D-06: The voice chain is Brian, then Ryan, with no Kokoro.**
  - Brian is the primary voice: ElevenLabs via fal, `fal-ai/elevenlabs/tts/eleven-v3`, voice "Brian".
  - Ryan is the automatic fallback: edge-tts `en-GB-RyanNeural` at +12%.
  - Kokoro is dropped. **AUDIO-03 is reworded** to "edge Ryan is the automatic fallback when fal/ElevenLabs fails", which is already built in quick task 261202-lxl.
  - If both voices fail, the run fails closed with a clear error.
- **D-07: A fallback day still publishes.** If Ryan is used, the video goes out with Ryan and the fallback is logged in the run metadata and summary. The voice used is recorded on every video.
- **D-08: Scripts aim for about 680 characters of narration,** which is roughly 45s with Brian on v3. The SCRIPT-02 hard cap stays at 60s.

### Music
- **D-09: Music comes from a curated CC0 pack of about 15 tracks.** The tracks are committed to the repo with a `licenses.json` manifest giving each track's source URL, licence and proof. Nothing is fetched at runtime. Tracks rotate, seeded per video, and must not repeat within the last N videos.
- **D-10: The mood is curious lo-fi.** That means light, playful lo-fi with soft plucks and a gentle beat. Music is ducked under narration, and the final mix targets about -14 LUFS, as RENDER-04 requires.

### Topics & tone
- **D-11: Research agents build the topic backlog, and the owner approves it.** The owner called this "very very important". A research agent on the strongest model is drafting 70–80 verified candidates in named series. The draft files are `02-TOPIC-BACKLOG-DRAFT.md` and `02-topic-backlog-draft.json` in this folder.
  - The owner reviews and cuts the draft before anything is committed as the seeded backlog for TOPIC-01.
  - Every topic carries a core concept (used for TOPIC-02 dedupe), a series tag (TOPIC-03), at least one verified source, and an evidence label.
  - Planning may scaffold the backlog format, but the content is whatever the owner approves.
- **D-11a: Topic direction is relatable human behaviour, with titles as questions.** The owner rejected the first draft on 2026-12-02. They like the subject matter of @MindFrame-24 (pets, asking for help, ghosting, solitude, friendship, emotional expression), but not its "Psychology of People Who…" storytelling.
  - Titles are questions, for example "Why do people talk to their pets?".
  - About 70% of topics are relatable social and emotional everyday behaviours, and about 30% are the best of the curious everyday habits.
  - The evidence and non-clinical rules still apply.
  - Nothing is copied from MindFrame.
- **D-11b: The backlog is approved.** On 2026-12-02 the owner approved the 78-topic redraft in `02-topic-backlog-draft.json` with "looks good". It is about 74% relatable social and emotional topics and 26% curious habits, across 8 series. It becomes the seeded backlog for TOPIC-01, and the draft's "Top 10" is the launch order.
- **D-14: Emotional topics stay, handled with care.** These are topics such as "I'm fine", hiding struggles, crying and loneliness in a crowd.
  - Each one is framed as normal human behaviour, never as pathology and never as advice.
  - Every video description includes the standard line "General psychology, not medical advice."
- **D-15: Myth-busting topics stay, and the fact-checker allows debunk framing.** A topic on the myth denylist passes only when the script clearly debunks the myth. If the myth is stated or implied as true, the script is rejected.
- **D-17 (2026-12-03): Every script uses one fixed retention structure.** The owner rejected the test script's opening and approved this format with "go with this format".
  1. **0–2 s, the question.** The script opens with the video title as a question, spoken word for word. The first word starts within 0.5 s. There is no intro and no "in this video".
  2. **2–5 s, the open loop.** A twist line creates a curiosity gap. The rotating hook patterns from VAR-02 (contradiction, number, scenario, confession, nobody-tells-you) vary this line only. The question always comes first.
  3. **5–35 s, the body.** It gives 2–3 quick reasons, and each one pays off on its own. A re-hook comes midway, for example "But here's the strange part…".
  4. **35–45 s, the payoff.** It closes the open loop, and the final line flows back into the opening question so the video loops seamlessly.
  The lint and hook check enforce two rules. The first sentence must equal the title question, ignoring case and punctuation. The second sentence must not answer the question outright.
- **D-16: On-screen text, titles and descriptions use US spelling and $ for currency.**
- **D-12: Tone is honest, light hedging.**
  - Narration wording follows the evidence: "research shows" only for robust findings, and "one study found" or "psychologists think" for weaker ones.
  - Videos never overclaim. "Science proves" and similar phrasing is banned.
  - Evidence is not labelled on screen.
  - This implements FACT-04 through narration wording.
- **D-13: The owner asked for helpful skills to be researched.** A research agent is evaluating Claude skills and MCP tools for Remotion, 3D, citation checking and scriptwriting, and writes its findings to `02-SKILLS-RESEARCH.md`. Skills are installed only after the owner approves.

### Claude's Discretion
- How AUDIO-02 timing is validated. fal already returns word timings, so Whisper may become a lightweight sanity check instead of an alignment step.
- The narrative archetypes (at least 4), hook-pattern library details, and how the similarity gate works (n-gram or embedding, and its threshold).
- How the scene-type schema maps to script metaphors, and how the camera moves are designed.
- The details of the fact-check pipeline:
  - an adversarial Haiku prompt,
  - Crossref or Semantic Scholar lookup,
  - a myth denylist seeded from `.planning/research/PITFALLS.md` Pitfall 5,
  - a capped rewrite loop that fails closed.
- The QA gate thresholds and the order of its checks.
- The YouTube metadata format: title under 100 characters, 3–5 hashtags, and a description with verified sources and the series tag.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope & requirements
- `.planning/ROADMAP.md` (Phase 2): goal and success criteria. Criterion 4's "Kokoro" is superseded by D-06.
- `.planning/REQUIREMENTS.md`: TOPIC-01..03, SCRIPT-01..04, FACT-01..06, VAR-01..05, AUDIO-02..04, RENDER-04, META-01 and OPS-08.
- `.planning/PROJECT.md`: Key Decisions, covering YouTube-only scope, the clay visual direction and the Brian voice.

### Research
- `.planning/research/PITFALLS.md`: Pitfall 1, on template sameness and the similarity gate, and Pitfall 5, on myths and fabricated citations.
- `.planning/research/FEATURES.md`, `.planning/research/ARCHITECTURE.md`, `.planning/research/STACK.md`.
- `.planning/phases/02-content-engine-audio-local-dry-run/02-TOPIC-BACKLOG-DRAFT.md` and `02-topic-backlog-draft.json`: the topic draft, pending owner approval.
- `.planning/phases/02-content-engine-audio-local-dry-run/02-SKILLS-RESEARCH.md`: the skills evaluation.

### Prior decisions
- `.planning/phases/01-foundation-render-feasibility-platform-unblocking/01-CONTEXT.md`: D-01..D-17, covering determinism, pins, safe zones and brand tokens.
- `docs/BRAND.md`: voice, palette and caption rules.
- `.planning/quick/261202-lxl-elevenlabs-fal-tts-provider/261202-lxl-SUMMARY.md`: the TTS provider and fallback.
- `.planning/quick/261202-miv-caption-restyle-callouts/261202-miv-SUMMARY.md`: the caption and callout overlays.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/audio`:
  - `getTtsProvider` and `synthesizeWithFallback`, which call fal Brian first and edge Ryan second.
  - `falCharsToTimings`.
  - The `probe` helpers.
- `packages/core`:
  - zod script schema, including the optional per-scene `callout` and the `tts` block.
  - `captionPages`.
  - `tokens.ts`: `SAFE_ZONE`, the layout bands and `BRAND`.
- `packages/video`:
  - `Captions.tsx`: upper third, dim and bright words.
  - `callouts/`: CountUp, LabelPill and Callout.
  - `Short.tsx`, which layers the scene, the callout and the captions.
  - `scenes/`: IconScene, HookTitle and Backdrop, which become the fallback.
- `apps/pipeline`: a CLI dispatcher where each command is a file under `src/commands/`. Existing commands include `tts`, `yt-*` and `smoke`.
- `packages/publishers/youtube`: the test publisher, which Phase 3 extends.

### Established Patterns
- Exact pins on @remotion/*, with a pin-check script and a no-unseeded-randomness check.
- A seeded RNG drives all variation. `--concurrency 2` is pinned in CI.
- Tests are written before the code, using vitest. Tests mock all network calls, so no fal or Claude calls happen in CI.
- Secrets live only in GitHub Secrets: FAL_KEY and YT_*. Phase 2 adds `ANTHROPIC_API_KEY`.

### Integration Points
- The new `dry-run` command chains these steps: topic, script, fact-check, variation, TTS, music mix, render, QA, metadata.
- The 3D scene layer replaces IconScene underneath the existing overlays in `Short.tsx`.

</code_context>

<specifics>
## Specific Ideas

- The visual reference is the owner's chosen Instagram reel style: soft clay 3D metaphor scenes with camera moves, upper-third captions that go from dim to bright, gold count-up numbers and label pills.
- The example topic is "Why do people push their chair in when they leave?". The existing fixture short45 uses it.

</specifics>

<deferred>
## Deferred Ideas

- Kokoro offline voice: dropped (D-06). Revisit only if fal and edge both prove unreliable.
- On-screen evidence-strength labels: not chosen (D-12). This could come back as a variation option later.
- AI-generated music via fal: not chosen (D-09).

</deferred>
</content>
</invoke>
