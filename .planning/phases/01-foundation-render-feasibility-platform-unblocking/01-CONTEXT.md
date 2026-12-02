# Phase 1: Foundation, Render Feasibility & Platform Unblocking - Context

**Gathered:** 2026-12-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Starting from a hand-written JSON script fixture, produce a real 1080x1920 H.264 short with an edge-tts voiceover and word-by-word highlighted captions inside platform safe zones. Rendering must be deterministic. A ~75s cut must render on a free GitHub Actions runner, with the benchmark recorded. In parallel, start every external lead-time platform item: a production-mode Google OAuth project with a live public test upload to YouTube, a configured Meta app, and a submitted TikTok audit.

Requirements: RENDER-01, RENDER-02, RENDER-03, AUDIO-01, PUB-05.

Not in this phase: topic engine, LLM script generation, fact-check, variation engine, music bed, QA gate, scheduled publishing. Those belong to Phases 2-4.

</domain>

<decisions>
## Implementation Decisions

### Brand look & captions
- **D-01:** Captions show 1–3 words per page, large and bold, in the lower-middle safe zone. The active word is highlighted with the video's accent color and a small pop/scale. Build them with `@remotion/captions` `createTikTokStyleCaptions` and render with `white-space: pre`.
- **D-02:** Apart from captions, the visuals are animated icons and simple shapes. Use open-license icon sets (Lucide/Iconify, MIT/Apache) plus `@remotion/shapes`/`@remotion/paths`, animated per scene. No stock footage, no AI imagery, no licensed assets.
- **D-03:** The accent color is a prop, so Phase 2's variation engine can change it. Phase 1 builds the brand system as tokens (palette, type scale, safe-zone constants) and does not hardcode them.

### Voice
- **D-04:** *(Superseded 2026-12-02: owner chose **`en-GB-RyanNeural` at +12%**, see docs/BRAND.md.)* The default voice is US female, `en-US-AvaNeural` (edge-tts). Phase 1 may audition 1–2 alternative US female voices, but Ava is the default. *(Superseded again 2026-12-02: primary voice is ElevenLabs Brian eleven-v3 via fal.ai; Ryan +12% retained as edge fallback — see docs/BRAND.md.)*
- **D-05:** Speech is slightly fast, +5–10% (edge-tts `rate`). Tune it against the sample render.
- **D-06:** Request `boundary="WordBoundary"` from edge-tts explicitly, and convert 100ns ticks to ms to build Remotion `Caption[]`. Put a swappable TTS provider interface behind this (AUDIO-01).
- **D-07:** **Kokoro contingency, pulled forward from AUDIO-03.** If edge-tts is blocked or unreliable from GitHub runner IPs during the Phase 1 CI benchmark, Phase 1 implements Kokoro as the CI-capable provider behind the same interface, including whatever word-timing approach it needs (Whisper alignment if Kokoro has no timestamps). If edge-tts works from the runner, Kokoro stays in Phase 2. The interface must be designed so this swap is trivial either way.

### Repo & CI
- **D-08:** The GitHub repo is public. Actions minutes are unlimited, and prompts, topics and state will be publicly visible. Secrets live only in GitHub Secrets. Never commit tokens, refresh tokens or `.env` files.
- **D-09:** The code is a pnpm workspaces monorepo following the research architecture: `packages/core` (zod schemas), `packages/audio`, `packages/video` (Remotion compositions), `packages/render`, `packages/state`, `packages/publishers`, and `apps/pipeline` (CLI per stage). Phase 1 creates the skeleton and fills only the packages it needs.
- **D-10:** Render and publish run as two Actions jobs, with the MP4 passed as a workflow artifact, so publish can be retried without re-rendering. Phase 1 needs at least the render job, and a manual `workflow_dispatch` test-upload job for the YouTube check.
- **D-11:** Phase 1 creates the GitHub remote with `gh repo create` under the user's account. Confirm the repo name with the user at that step. No remote exists today.

### Platform accounts
- **D-12:** *(Narrowed by D-16: only the YouTube channel and the Google Cloud project apply.)* No channel accounts exist yet. Phase 1 includes a human checklist (a `checkpoint:human-action` task) to create:
  - the YouTube channel
  - an Instagram Business/Creator account with a linked Facebook Page
  - a TikTok account
  - a Google Cloud project with the OAuth consent screen "In production"
  - a Meta developer app
  - a TikTok developer app, with the audit submitted
- **D-13:** The channel name and handle are **"Psychology Explained"**. Use a close variant if the handle is taken. *Outcome 2026-12-01: all variants were taken; the channel is **"The Why Of Habits" (@TheWhyOfHabits)**, a Brand Account under the owner's Google account.*
- **D-14:** For the YouTube test upload, upload the Phase 1 sample render with `privacyStatus: "public"`. Use the API to assert it is actually public, record the result (this resolves the private-lock research conflict), then delete the video so the channel starts clean.
- **D-15:** *(Outcome 2026-12-01: **Portugal**. The TikTok concern below is moot under D-16.)* The accounts are registered in an **EU country**. Downstream implication: TikTok Creator Rewards is only available in DE/FR within the EU, so record which country is used and flag it if it isn't DE/FR. YPP is available EU-wide. This does not block Phase 1 technical work. Platform-status results (YouTube public result, Meta app state, TikTok audit state) are recorded in a committed status doc.

- **D-16 (2026-12-01, owner):** Scope is **YouTube Shorts only**. Instagram, TikTok and the Meta app are dropped from v1, and one ~45s cut is made per topic. Phase 1 keeps the 75s fixture only as the worst-case render benchmark.
- **D-17 (2026-12-01, owner):** Resolves D-11: the public repo is **`the-why-of-habits`** (same name as the channel) under `sulmanpucit`. GitHub Pages from `/docs` hosts the homepage, privacy policy and terms that the Google consent screen requires.

### Claude's Discretion
- Overall visual mood and palette (the user said "you decide"). Pick something legible, high-contrast and premium-feeling. Document it as brand tokens.
- Fonts: choose an OFL display font plus a body font via `@remotion/google-fonts`, bundled so CI renders identically.
- Content of the hand-written fixture script, the benchmark methodology, and the CI dependency setup.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project scope
- `.planning/PROJECT.md` — vision, constraints, key decisions
- `.planning/REQUIREMENTS.md` — RENDER-01/02/03, AUDIO-01, PUB-05 definitions
- `.planning/ROADMAP.md` — Phase 1 goal and 5 success criteria

### Research
- `.planning/research/SUMMARY.md` — synthesized decisions and the YouTube private-lock conflict to resolve
- `.planning/research/STACK.md` — pinned versions (Remotion 4.0.548 exact, edge-tts 7.4.2), Linux deps, caption timing
- `.planning/research/ARCHITECTURE.md` — monorepo package layout, staged pipeline, state branch
- `.planning/research/PITFALLS.md` — OAuth Testing-mode 7-day expiry, Remotion CI pitfalls, edge-tts 403s, determinism
- `.planning/research/FEATURES.md` — safe zones, hook-at-frame-0 expectations
- `CLAUDE.md` — tech stack table, "Do NOT use" list

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None. This is a greenfield repo: only `CLAUDE.md` and `.planning/` exist.

### Established Patterns
- None yet. Phase 1 establishes them: pnpm monorepo, zod schemas in `packages/core`, exact-pinned `@remotion/*` versions.

### Integration Points
- A GitHub remote is created in this phase (D-11), and GitHub Secrets are populated with the YouTube OAuth client and refresh token.

</code_context>

<specifics>
## Specific Ideas

- The sample render doubles as the YouTube public-visibility test video (D-14).
- Ava (US female), slightly fast, is the channel's voice identity.
- The caption feel is "1–3 bold words, current word pops in the accent color".

</specifics>

<deferred>
## Deferred Ideas

- Per-video variation of layout/archetype/pacing belongs to Phase 2 (VAR-*). Phase 1 only makes the accent and tokens prop-driven.
- If edge-tts works on runners, Kokoro fallback and Whisper alignment remain in Phase 2 (AUDIO-02/03).

</deferred>

---

*Phase: 01-foundation-render-feasibility-platform-unblocking*
*Context gathered: 2026-12-01*
