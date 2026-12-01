# Walking Skeleton — Psychology Explained

**Phase:** 1
**Generated:** 2026-12-01

## Capability Proven End-to-End

A hand-written JSON script goes through edge-tts voiceover with WordBoundary timings, then word-by-word highlighted captions, then a Remotion render, and comes out as a 1080x1920 H.264 MP4. The MP4 is uploaded as a workflow artifact by a free GitHub Actions runner, and a separate job can publish it to YouTube publicly and verify it.

This project has no app UI and no database. The "stack" is: fixture JSON, the TTS provider, caption timing, the Remotion composition, programmatic render, the CI render job, the MP4 artifact, and the publish job.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Language / runtime | TypeScript 5.x on Node 22 LTS (`.nvmrc` = 22), ESM (`"type": "module"`) | One language across renderer and orchestrator. The local default Node 18.15 is too old, so nvm Node 22 is used |
| Package manager / layout | pnpm workspaces monorepo (D-09): `packages/{core,audio,video,render,state,publishers}`, `apps/pipeline`. Package scope is `@pe/*` | Matches the research architecture. Packages are consumed as TS source (no build step), and `packages/video` stays Node-free because webpack bundles it |
| Rendering | Remotion 4.0.548, every `@remotion/*` pinned exact via root `pnpm.overrides`, plus `scripts/check-remotion-pins.mjs` in CI. Programmatic `bundle` → `selectComposition` → `renderMedia` with explicit codec/crf/preset/pixelFormat/concurrency | Mismatched versions throw at render time. Making output-affecting options explicit keeps renders deterministic |
| Composition contract | A single composition `Short` (1080x1920, 30 fps). `durationInFrames` comes from `calculateMetadata` using `props.audioDurationMs + props.tailMs`. Props are validated by zod 4.6.7 `VideoPropsSchema` in `@pe/core` | Duration is derived purely from props, so there is no media probing in the browser |
| Brand system | Tokens live in `@pe/core/tokens` (palette, type scale, `SAFE_ZONE`). The accent is a prop (D-03). Fonts come from `@remotion/google-fonts` (Montserrat 800/900 display, Inter 500/600 body) | Phase 2's variation engine changes props, not code |
| Captions | WordTiming[] → Remotion `Caption[]` (punctuation is restored by index from the script) → `createTikTokStyleCaptions` → capped to 1–3 words per page → rendered with `white-space: pre`. The active word gets the accent color and a spring pop (D-01) | Uses documented Remotion paging and keeps D-01's look |
| Visuals | lucide-react icons plus `@remotion/shapes`/`@remotion/paths`, animated per scene. `random(seed)` from remotion is the only randomness (D-02) | No licensed assets. Rendering is deterministic |
| TTS | A `TtsProvider` interface in `@pe/audio`. `EdgeTtsProvider` spawns `packages/audio/python/edge_tts_cli.py` (edge-tts 7.4.2, `boundary="WordBoundary"`, voice `en-US-AvaNeural`, rate +5..10%). It is selected by `TTS_PROVIDER` env through `getTtsProvider()` (D-04..D-07) | Swappable. Kokoro plugs in behind the same interface (D-07 contingency, or Phase 2) |
| Determinism | Committed fixture audio (`fixtures/<cut>/narration.mp3` + `words.json`). Acceptance is equal ffmpeg framemd5 (video) and md5 (audio) across two renders. CI grep bans `Math.random`/`Date.now`/`new Date(` in `packages/video/src` | TTS output is non-reproducible network output. Determinism is defined over props plus committed audio |
| CLI | `pnpm pipeline <command>` → `apps/pipeline/src/cli.ts` dynamically imports `./commands/<command>.ts`. Commands: `tts`, `render`, `yt-oauth-bootstrap`, `yt-test-upload`, `yt-token-check` | One file per stage command. Adding a command never edits a shared file |
| CI / deployment target | Public GitHub repo (D-08) on GitHub Actions `ubuntu-24.04` (4 vCPU / 16 GB). Workflows: `ci.yml` (tests, pin check, secret scan, randomness ban), `render-bench.yml` (render job, MP4 artifact, benchmark JSON, edge-tts smoke), `yt-test-upload.yml` (`workflow_dispatch`, downloads the artifact by run id, D-10), `yt-token-check.yml` | Free and unmetered. Render and publish are separate jobs, so publish can be retried without re-rendering |
| Secrets / auth | Google OAuth Desktop client, with the refresh token minted locally by `pnpm pipeline yt-oauth-bootstrap` (printed to the terminal only) and stored only in GitHub Secrets `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`. Workflows default to `permissions: contents: read` | Public repo: nothing secret is ever committed (D-08) |
| Platform status record | `docs/PLATFORM-STATUS.md` (committed, no secrets), `docs/PLATFORM-SETUP.md` (human checklist), `docs/BENCHMARK.md` (runner numbers plus the D-07 verdict) | D-15 asks for a committed status doc |

## Stack Touched in Phase 1

- [ ] Project scaffold: pnpm workspace, TS config, vitest, pin check, `.gitignore` for secrets, failing E2E smoke, core/audio contracts (Plan 01)
- [ ] "Route": the `pnpm pipeline render --dir fixtures/short45` command, end to end, smoke test GREEN (Plan 07)
- [ ] "Data": a real write (TTS mp3 + words.json produced by edge-tts) and a real read (the fixture is read, validated, and turned into props) (Plan 07)
- [ ] "UI": a viewable MP4 with branded captions and animated scenes for a human to judge (Plan 02; fixtures for both cuts at the tuned voice rate come from Plan 07)
- [ ] Deployment: render job on a GitHub Actions runner producing a downloadable artifact, plus a publish job that uploads to YouTube (Plans 03, 05)

## Out of Scope (Deferred to Later Slices)

- LLM script generation, the topic backlog, fact-check, the similarity gate (Phase 2)
- Per-video variation of archetype, layout, and pacing (Phase 2, VAR-*). Phase 1 only makes the accent and tokens prop-driven
- Kokoro fallback and Whisper alignment (Phase 2, AUDIO-02/03). They are pulled into Phase 1 only if the D-07 gate triggers (Plan 06)
- Music bed, loudness normalization, QA gate (Phase 2)
- Scheduled cron, the `state` branch, idempotent publish ledger, issue alerting (Phase 3)
- Instagram and TikTok publishers, token rotation (Phase 4). Phase 1 only sets up the apps and submits the audit

## Subsequent Slice Plan

- Phase 2: one command turns the next backlog topic into two fact-checked, varied, QA-passed cuts plus metadata (LLM script → same TTS → same render)
- Phase 3: a daily scheduled run publishes the 45s cut to YouTube Shorts, idempotently, with alerting
- Phase 4: Instagram Reels and TikTok publishing, topic replenishment, a performance log
