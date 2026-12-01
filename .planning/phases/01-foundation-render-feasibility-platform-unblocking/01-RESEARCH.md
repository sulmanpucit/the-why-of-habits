# Phase 1: Foundation, Render Feasibility & Platform Unblocking - Research

**Researched:** 2026-12-01
**Domain:** Remotion programmatic rendering in a pnpm monorepo, edge-tts word timings, GitHub Actions render benchmark, Google/Meta/TikTok platform onboarding
**Confidence:** MEDIUM-HIGH (stack and edge-tts verified live; platform human steps and CI timing are not yet measured)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Captions show 1–3 words per page, large and bold, in the lower-middle safe zone. The active word is highlighted with the video's accent color and a small pop/scale. Build them with `@remotion/captions` `createTikTokStyleCaptions` and render with `white-space: pre`.
- **D-02:** Apart from captions, the visuals are animated icons and simple shapes. Use open-license icon sets (Lucide/Iconify, MIT/Apache) plus `@remotion/shapes`/`@remotion/paths`, animated per scene. No stock footage, no AI imagery, no licensed assets.
- **D-03:** The accent color is a prop, so Phase 2's variation engine can change it. Phase 1 builds the brand system as tokens (palette, type scale, safe-zone constants) and does not hardcode them.
- **D-04:** The default voice is US female, `en-US-AvaNeural` (edge-tts). Phase 1 may audition 1–2 alternative US female voices, but Ava is the default.
- **D-05:** Speech is slightly fast, +5–10% (edge-tts `rate`). Tune it against the sample render.
- **D-06:** Request `boundary="WordBoundary"` from edge-tts explicitly, and convert 100ns ticks to ms to build Remotion `Caption[]`. Put a swappable TTS provider interface behind this (AUDIO-01).
- **D-07:** **Kokoro contingency, pulled forward from AUDIO-03.** If edge-tts is blocked or unreliable from GitHub runner IPs during the Phase 1 CI benchmark, Phase 1 implements Kokoro as the CI-capable provider behind the same interface, including whatever word-timing approach it needs (Whisper alignment if Kokoro has no timestamps). If edge-tts works from the runner, Kokoro stays in Phase 2. The interface must be designed so this swap is trivial either way.
- **D-08:** The GitHub repo is public. Actions minutes are unlimited, and prompts, topics and state will be publicly visible. Secrets live only in GitHub Secrets. Never commit tokens, refresh tokens or `.env` files.
- **D-09:** The code is a pnpm workspaces monorepo following the research architecture: `packages/core` (zod schemas), `packages/audio`, `packages/video` (Remotion compositions), `packages/render`, `packages/state`, `packages/publishers`, and `apps/pipeline` (CLI per stage). Phase 1 creates the skeleton and fills only the packages it needs.
- **D-10:** Render and publish run as two Actions jobs, with the MP4 passed as a workflow artifact, so publish can be retried without re-rendering. Phase 1 needs at least the render job, and a manual `workflow_dispatch` test-upload job for the YouTube check.
- **D-11:** Phase 1 creates the GitHub remote with `gh repo create` under the user's account. Confirm the repo name with the user at that step. No remote exists today.
- **D-12:** No channel accounts exist yet. Phase 1 includes a human checklist (a `checkpoint:human-action` task) to create: the YouTube channel; an Instagram Business/Creator account with a linked Facebook Page; a TikTok account; a Google Cloud project with the OAuth consent screen "In production"; a Meta developer app; a TikTok developer app, with the audit submitted.
- **D-13:** The channel name and handle are **"Psychology Explained"**. Use a close variant if the handle is taken.
- **D-14:** For the YouTube test upload, upload the Phase 1 sample render with `privacyStatus: "public"`. Use the API to assert it is actually public, record the result (this resolves the private-lock research conflict), then delete the video so the channel starts clean.
- **D-15:** The accounts are registered in an **EU country**. Downstream implication: TikTok Creator Rewards is only available in DE/FR within the EU, so record which country is used and flag it if it isn't DE/FR. YPP is available EU-wide. This does not block Phase 1 technical work. Platform-status results (YouTube public result, Meta app state, TikTok audit state) are recorded in a committed status doc.

### Claude's Discretion
- Overall visual mood and palette (the user said "you decide"). Pick something legible, high-contrast and premium-feeling. Document it as brand tokens.
- Fonts: choose an OFL display font plus a body font via `@remotion/google-fonts`, bundled so CI renders identically.
- Content of the hand-written fixture script, the benchmark methodology, and the CI dependency setup.

### Deferred Ideas (OUT OF SCOPE)
- Per-video variation of layout/archetype/pacing belongs to Phase 2 (VAR-*). Phase 1 only makes the accent and tokens prop-driven.
- If edge-tts works on runners, Kokoro fallback and Whisper alignment remain in Phase 2 (AUDIO-02/03).
- Monetization country fit (TikTok Creator Rewards limited to DE/FR in the EU) needs revisiting before Phase 4 TikTok work.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RENDER-01 | Remotion renders 1080×1920 H.264 from JSON props, deterministically | Programmatic render pattern, `calculateMetadata` from props, seeded `random()`, pinned render options, framemd5 determinism check |
| RENDER-02 | Word-by-word highlighted captions within safe zones | `createTikTokStyleCaptions` API (verified), conservative safe-zone box, caption component pattern |
| RENDER-03 | Both cuts render on a free GitHub runner within limits | Public-repo runner = 4 vCPU/16GB (verified), apt deps (verified), benchmark protocol, `/usr/bin/time -v` |
| AUDIO-01 | edge-tts with explicit WordBoundary behind a swappable provider interface | Live-verified event shape, tick conversion, punctuation stripping, `TtsProvider` interface |
| PUB-05 | OAuth "In production", Meta app configured, TikTok audit submitted | YouTube upload doc verified, OAuth expiry rules verified, human checklist, status doc format |
</phase_requirements>

## Summary

The rendering side is low-risk and well-documented. Remotion 4.0.548 exposes `bundle()` / `selectComposition()` / `renderMedia()` for Node, `createTikTokStyleCaptions` is available and does what D-01 needs, and Ubuntu 24.04 apt dependencies are documented. A public repo gets a 4 vCPU / 16 GB / 14 GB-disk standard runner for free, which is better than the 2 vCPU assumption in the older research. The real unknowns are measured ones: 75s render wall time and peak RSS on that runner, and whether edge-tts is reachable from runner IPs. Both are answered only by running the workflow, so the plan must put the benchmark workflow early and gate the D-07 Kokoro decision on its result.

edge-tts 7.4.2 was installed and run on this machine during research. `boundary="WordBoundary"` yields events `{type, offset, duration, text}` with offset/duration in 100 ns ticks (divide by 10,000 for ms). **Important finding:** the `text` of each WordBoundary event has trailing/leading punctuation stripped (`"chair?"` came back as `chair`, `"5%"`, `"Dunning-Kruger"`, `"e.g."`, `"3.5"` stayed whole). So caption tokens must be aligned back to the script's whitespace-split words by index if display punctuation is wanted. zod: Remotion 4.0.548 itself pins `zod 4.6.7` (in `@remotion/zod-types` dependencies and `@remotion/studio` dependencies), so pin zod 4.6.7 exact and the zod 3-vs-4 question from STACK.md is resolved.

The platform half is mostly human work with a few API checks. The YouTube insert doc states "Videos uploaded from unverified API projects are not restricted to private viewing mode" at 1 quota unit per upload, which contradicts older community knowledge; the live public upload in this phase is the tie-breaker. Criterion 4's "refresh token survives beyond 7 days" cannot be proven on day one: plan a deferred check (a dispatch workflow run on day 8+) and record the token issue date in the status doc.

**Primary recommendation:** Build in this order: (1) workspace skeleton + schemas, (2) fixture + edge-tts provider + caption conversion with unit tests, (3) Remotion composition and local render with determinism check, (4) CI render+benchmark workflow (early, because it decides D-07), (5) platform human-action checklist started in parallel from day one (lead-time items), (6) YouTube test-upload workflow, (7) status doc.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| TTS + word timings | Python subprocess (edge-tts) called from Node `packages/audio` | — | edge-tts is Python-only reference; Node owns orchestration and normalization to `Caption[]` |
| Caption paging | Node (pure fn in `packages/audio` or `core`) | Remotion composition renders pages | `createTikTokStyleCaptions` is pure and runs in Node; compute once, pass pages as props |
| Duration calculation | `calculateMetadata` in composition (pure from props) | audio stage supplies `audioDurationMs` | Avoids media-probing in the browser; keeps render pure |
| Rendering | Node `packages/render` (Chromium + ffmpeg) | CI render job | Heavy; isolated from publishing |
| Determinism | Upstream seed in props; composition uses `random(seed)` only | Verification script (ffmpeg framemd5) | Variation and randomness frozen into props |
| YouTube test upload | Node script/CLI in `packages/publishers` + `apps/pipeline` | Separate `workflow_dispatch` job | Needs no Chromium; consumes MP4 artifact (D-10) |
| Platform onboarding | Human (browser consoles) | `docs/PLATFORM-STATUS.md` committed record | Cannot be automated; ToS forbids browser automation |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| remotion, @remotion/cli, @remotion/renderer, @remotion/bundler | 4.0.548 exact | Compose + programmatic render | `[VERIFIED: npm registry]` all at 4.0.548 on 2026-12-01 |
| @remotion/captions | 4.0.548 | `Caption` type + `createTikTokStyleCaptions` | `[CITED: remotion.dev/docs/captions/create-tiktok-style-captions]` |
| @remotion/google-fonts | 4.0.548 | OFL fonts | `[VERIFIED: npm registry]` |
| @remotion/shapes, @remotion/paths, @remotion/transitions | 4.0.548 | Shapes, path animation, transitions | `[VERIFIED: npm registry]` |
| @remotion/zod-types | 4.0.548 (optional) | `zColor()` for accent prop in Studio | depends on `zod 4.6.7` `[VERIFIED: npm registry]` |
| zod | **4.6.7 exact** | Schemas in `core`; Remotion props | Remotion 4.0.548 devDependency and @remotion/zod-types dependency are `4.6.7` `[VERIFIED: npm registry]` |
| typescript | 5.x (npm latest is 7.0.2 - do NOT jump; stay on 5.x per CLAUDE.md) | Types | CLAUDE.md says 5.x `[CITED: CLAUDE.md]` |
| react / react-dom | 19.x (Remotion devDep is 19.3.1) | Compositions | Remotion peer `>=16.8.0` `[VERIFIED: npm registry]` |
| lucide-react | 1.85.0 | Icons as React SVG | MIT; peer react 16.5–19 `[VERIFIED: npm registry]` |
| edge-tts (PyPI) | 7.4.2 | TTS + WordBoundary | Installed and run locally, works with `en-US-AvaNeural` `[VERIFIED: local run 2026-12-01]` |
| googleapis | 190.0.0 | YouTube upload + OAuth2 client | `[VERIFIED: npm registry]` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest | 5.1.2 | Unit tests | slopcheck flagged name as "close to vite" (false positive for a ubiquitous package) - `[WARNING: slopcheck flagged as suspicious - verify before using.]` Planner: one-line human sanity check or use after confirming npm page |
| tsx | 4.23.15 | Run TS CLIs in dev/CI | OK |
| p-retry | 9.0.0 | Backoff for TTS/upload | OK (ESM-only; fine in an ESM workspace) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `googleapis` | `google-auth-library` + `fetch` | Smaller install; `googleapis` is huge but simplest for resumable upload. Use `googleapis` (CLAUDE.md-listed). |
| `lucide-react` | `lucide-static` SVG strings | Not needed; React components animate cleanly |

**Installation (pin exact, no caret):**
```bash
pnpm add -E remotion@4.0.548 @remotion/cli@4.0.548 @remotion/renderer@4.0.548 \
  @remotion/bundler@4.0.548 @remotion/captions@4.0.548 @remotion/google-fonts@4.0.548 \
  @remotion/shapes@4.0.548 @remotion/paths@4.0.548 @remotion/transitions@4.0.548 \
  @remotion/zod-types@4.0.548 zod@4.6.7 lucide-react@1.85.0 react react-dom
pnpm add -E googleapis@190.0.0 p-retry
pnpm add -D -E vitest tsx typescript@5
python3 -m venv .venv && .venv/bin/pip install edge-tts==7.4.2
```
Enforce the exact pin with a root `pnpm.overrides` block for every `@remotion/*` and a CI check script that fails if any `@remotion/*` version differs from `remotion`'s. `[CITED: CLAUDE.md]` mismatch throws at render time.

## Package Legitimacy Audit

slopcheck was installed (`/opt/homebrew/bin/slopcheck`) and run with `scan <pkg> --pkg npm` (the `install` subcommand would install and was not used). No postinstall scripts on remotion, googleapis, lucide-react, p-retry, @remotion/renderer (`npm view scripts.postinstall` empty).

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| remotion, @remotion/{captions,renderer,bundler,google-fonts} | npm | years | high | github.com/remotion-dev/remotion | [OK] | Approved |
| googleapis | npm | years | high | github.com/googleapis/google-api-nodejs-client | [OK] | Approved |
| zod | npm | years | very high | github.com/colinhacks/zod | [OK] | Approved |
| lucide-react | npm | years | high | github.com/lucide-icons/lucide | [OK] | Approved |
| p-retry, tsx | npm | years | high | github | [OK] | Approved |
| edge-tts | PyPI | years | high | github.com/rany2/edge-tts | [OK] | Approved |
| vitest | npm | years | very high | github.com/vitest-dev/vitest | name-similarity warning ("close to vite") | Flagged - false positive, widely used; planner adds a one-line verify note |

**Packages removed ([SLOP]):** none. **Flagged ([SUS]):** vitest (name-similarity only). Note that package names above come from CLAUDE.md/STACK.md (authoritative project docs) and Remotion docs, so they are `[VERIFIED]`; `p-retry`, `tsx`, `vitest` came from training knowledge plus registry/slopcheck and are low-risk but strictly `[ASSUMED]` by the provenance rule.

## Architecture Patterns

### System Architecture Diagram

```
fixtures/script.fixture.json (hand-written: scenes[] with narration text, icon names)
        |
        v
[apps/pipeline tts] --spawn--> python edge_tts_cli.py (Communicate, WordBoundary)
        |                          |-> out/narration.mp3
        |                          |-> out/words.json (ticks)
        v
[packages/audio] ticks->ms ->  Caption[] ; ffprobe -> audioDurationMs
        |
        v
[packages/core] VideoProps (zod): {seed, accent, tokens, scenes[], captions[], audioFile, audioDurationMs, fps}
        |
        v
[packages/render] bundle(entry, publicDir=runDir) -> selectComposition(inputProps)
        |             (calculateMetadata: durationInFrames from audioDurationMs)
        v
   renderMedia(h264, fixed crf/preset/pixelFormat/concurrency) --> out/short.mp4
        |                                  \
        v                                   -> benchmark.json (wall, peak RSS via /usr/bin/time -v)
[ffprobe QA-lite: 1080x1920, h264, audio present]
        |
   actions/upload-artifact  --> [publish job: download artifact] --> YouTube insert(public)
                                         -> videos.list(status) assert public -> videos.delete
                                         -> docs/PLATFORM-STATUS.md (committed result)
```

### Recommended Project Structure
```
pnpm-workspace.yaml          # packages: ['packages/*','apps/*']
package.json                 # pnpm.overrides pinning @remotion/* ; "packageManager": "pnpm@<ver>"
.node-version / .nvmrc       # 22
tsconfig.base.json
packages/
  core/        # zod: Script, VideoProps, WordTiming, Tokens ; brand tokens + SAFE_ZONE consts
  audio/       # TtsProvider interface, edge-tts provider, tick->ms, ffprobe duration, caption building
    python/edge_tts_cli.py
  video/       # Remotion: src/index.ts (registerRoot), Root.tsx, Short.tsx, scenes/, Captions.tsx, fonts.ts
  render/      # render(props, out) : bundle+selectComposition+renderMedia ; determinism script
  state/       # empty skeleton (Phase 3)
  publishers/  # youtube/uploadTest.ts only
apps/pipeline/ # CLI: tts, render, yt-test-upload, bench
fixtures/      # script.fixture.json, narration.fixture.mp3 + words.fixture.json (committed for determinism)
docs/PLATFORM-STATUS.md
scripts/oauth-bootstrap-youtube.mjs
.github/workflows/render-bench.yml, yt-test-upload.yml, ci.yml
```
`packages/video` must stay free of Node-only deps (fs, anthropic) - it is webpack-bundled; it imports only `core` types/zod and `remotion`/`@remotion/*`. Make the workspace package resolvable by webpack: export TS source via `exports` pointing at `src/*.ts` and keep `core` buildless (consumed as TS source) to avoid a build step; Remotion's webpack handles TS/TSX. `[ASSUMED]` that workspace symlinks resolve in Remotion's bundler without extra `webpackOverride`; add a smoke test early (first render task) and if it fails, add `webpackOverride` with `resolve.symlinks: true` / alias for `@pe/core`.

### Pattern 1: Programmatic render
```ts
// Source: https://www.remotion.dev/docs/ssr-node  [CITED]
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const serveUrl = await bundle({
  entryPoint: path.resolve('packages/video/src/index.ts'),
  publicDir: runDir,               // contains narration.mp3 so staticFile('narration.mp3') resolves [CITED: /docs/bundle publicDir]
});
const composition = await selectComposition({serveUrl, id: 'Short', inputProps: props});
await renderMedia({
  composition, serveUrl, inputProps: props,
  codec: 'h264', crf: 20, x264Preset: 'medium', pixelFormat: 'yuv420p',
  audioCodec: 'aac', enforceAudioTrack: true,
  concurrency: Number(process.env.RENDER_CONCURRENCY ?? 2),
  chromeMode: 'headless-shell', timeoutInMilliseconds: 120_000,
  outputLocation: out,
});
```
Pass identical `inputProps` to `selectComposition` and `renderMedia`. Set output-affecting options explicitly (render-media doc lists `gl`, `chromeMode`, `crf`, `x264Preset`, `pixelFormat`, `audioCodec` as defaults that vary) `[CITED: remotion.dev/docs/renderer/render-media]`.

### Pattern 2: Duration from props, not from media probing
Audio stage measures duration with `ffprobe` and stores `audioDurationMs` in props. Composition:
```tsx
<Composition id="Short" component={Short} width={1080} height={1920} fps={30}
  schema={VideoPropsSchema} defaultProps={fixtureProps}
  calculateMetadata={({props}) => ({
    durationInFrames: Math.ceil((props.audioDurationMs + props.tailMs) / 1000 * props.fps)})}/>
```
`calculateMetadata` returning `durationInFrames`/`props` is documented `[CITED: remotion.dev/docs/dynamic-metadata]`. Pure from props = deterministic. The docs' audio helper is not named, hence the ffprobe route.

### Pattern 3: Swappable TTS provider
```ts
export interface WordTiming { text: string; startMs: number; endMs: number }
export interface TtsResult { audioPath: string; audioDurationMs: number; words: WordTiming[]; provider: string; voice: string }
export interface TtsProvider {
  readonly name: string;
  synthesize(input: {text: string; voice: string; rate: string; outDir: string}): Promise<TtsResult>;
}
// EdgeTtsProvider: spawn(venv python, [edge_tts_cli.py], stdin JSON) -> writes mp3 + words.json (raw ticks)
// KokoroProvider: same shape; word timing via Whisper alignment (only built if D-07 triggers)
```
Python helper (verified shape on 2026-12-01):
```python
# Source: edge-tts 7.4.2 communicate.py (local inspection) [VERIFIED]
import asyncio, edge_tts, json, sys
async def main(req):
    c = edge_tts.Communicate(req["text"], req["voice"], rate=req["rate"], boundary="WordBoundary")
    words, audio = [], bytearray()
    async for ch in c.stream():
        if ch["type"] == "audio": audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append({"text": ch["text"], "offsetTicks": ch["offset"], "durationTicks": ch["duration"]})
    open(req["mp3"], "wb").write(audio)
    json.dump(words, open(req["json"], "w"))
asyncio.run(main(json.load(sys.stdin)))
```
`rate` format is `"+8%"`. Tick conversion: `startMs = offset / 10_000`, `endMs = (offset + duration) / 10_000` (100 ns ticks). Validation to unit-test: monotonic non-decreasing starts, `last.endMs <= audioDurationMs + tolerance`, word count equals script whitespace-token count (fail loudly otherwise).

### Pattern 4: Captions
- Map `WordTiming[]` to `Caption[]`: `{text: (i===0?'':' ')+displayWord, startMs, endMs, timestampMs: startMs, confidence: null}`. Display word comes from the script's whitespace-split token at index i (restores punctuation edge-tts strips); verify normalized equality of letters/digits, else fall back to the edge text.
- `createTikTokStyleCaptions({captions, combineTokensWithinMilliseconds: ~600})` yields 1–3 word pages; `800` is a starting guess to tune on the sample; `breakOnSilenceAfterMilliseconds` (4.0.514+) optional `[CITED]`. Pages have `startMs`, `durationMs`, `tokens[{text,fromMs,toMs}]`.
- Render: find page by `currentMs`, `whiteSpace: 'pre'`, active token by `fromMs<=ms<toMs` gets accent color + `spring` scale. Compute pages in Node, pass as props (or compute in the component with the pure fn; both deterministic).
- Gap between pages: page lasts until next page starts per docs; accept.

### Safe zones (1080x1920, conservative union)
Sources vary and are mostly ad-oriented `[CITED: adaptlypost/ignitesocial via WebSearch, MEDIUM-LOW]`: TikTok ≈ top 108, bottom 320, left 60, right 120; Shorts ≈ top 120, bottom 300, right 96; Reels ≈ top 210, bottom 310, right 84. Union (put in `core` tokens, not hardcoded in components):
`SAFE = {top: 210, bottom: 320, left: 60, right: 120}` → usable box x 60–960, y 210–1600. Caption block center around y ≈ 1050–1350 ("lower-middle"), max width 840, never below y=1600. The right 120px rail is the stricter limit. Note: there is no official organic-post spec; visually preview on real apps in the final manual check. The hook/title text uses the same box.

### Determinism
- Only `random('seed-string')` from `remotion` (seed derived from `props.seed`); never `Math.random()`, `Date.now()`, `new Date()`; Remotion renders on multiple threads so `Math.random()` diverges `[CITED: remotion.dev/docs/random]`. Add an ESLint/grep CI check for `Math.random|Date.now|new Date(` in `packages/video`.
- Fonts via `@remotion/google-fonts` `loadFont(style, {weights:[...], subsets:['latin']})`; omitting weights/subsets in v4 loads everything (many requests, timeouts) `[CITED: /docs/google-fonts/load-font]`. Note it fetches from Google at render time (implied, not stated) - for CI determinism and offline safety, **recommended**: also verify the render passes with the network dependency, and if flaky, vendor the woff2 into `packages/video/public/fonts` and use `@font-face` + `staticFile` (`[ASSUMED]` fallback; decide after CI benchmark).
- The TTS mp3 is network output and not reproducible across calls: determinism applies to (props + committed audio file). Commit `fixtures/narration.fixture.mp3` + `words.fixture.json` and run determinism against them.
- Verify: render twice with same props/concurrency; compare `sha256sum` of the files AND the decoded stream hash `ffmpeg -v error -i a.mp4 -map 0:v -f framemd5 - ` and `-map 0:a -f md5 -`. x264 multi-threading may make byte-level files differ even if frames are identical, so frame-level equality is the acceptance bar and file hash is a bonus (`[ASSUMED]`; the benchmark will tell). Keep `RENDER_CONCURRENCY` fixed between the two runs; also run once at concurrency 1 vs 2 as an exploratory check.

### Anti-Patterns to Avoid
- `^` on `@remotion/*` or version drift between packages.
- Using the system Node 18.15 (local default) - use Node 22 (nvm has v22.22.2/v24.11.1 installed locally); local `pnpm` shim via corepack is broken (cannot find pnpm 12.4.2) → run `corepack prepare`/`corepack enable` under Node 22 or `npm i -g pnpm` and set `packageManager`.
- Fetching audio via URL at render time; keep audio in `publicDir`.
- Symlinks in `publicDir` (bundle breaks if link target disappears) `[CITED: /docs/bundle]`.
- Unseeded randomness, `Date`, `<Audio>` network URLs.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Caption paging | Custom word grouping | `createTikTokStyleCaptions` | Documented, handles whitespace/page breaks |
| Seeded random | Custom PRNG | Remotion `random(seed)` | Cross-thread consistent |
| OAuth token exchange / resumable upload | Hand-built HTTP | `googleapis` `youtube.videos.insert` with `google.auth.OAuth2` | Handles refresh + resumable |
| Duration probing | Parsing mp3 headers | `ffprobe -show_entries format=duration` | Exact, ffmpeg already installed |
| Retry/backoff | Ad-hoc loops | `p-retry` | Standard |
| Fonts | Local font files by hand | `@remotion/google-fonts` | OFL, versioned with Remotion |
| Icons | Hand-drawn SVG sets | `lucide-react` | MIT |

## Common Pitfalls

### Pitfall 1: OAuth app left in "Testing"
**What goes wrong:** Refresh tokens expire after 7 days (external user type, Testing status) `[CITED: developers.google.com/identity/protocols/oauth2#expiration]`.
**How to avoid:** Set Publishing status to "In production" BEFORE running the bootstrap script; tokens issued while in Testing stay 7-day tokens - re-run bootstrap after switching. Record the token issue date and run a day-8+ validation (see Deferred Verification below). Other invalidations: user revocation, 6 months unused, 100 refresh tokens per account per client ID (silently invalidating the oldest).
**Warning signs:** `invalid_grant` on refresh.

### Pitfall 2: Unverified production app consent warning
Moving a sensitive-scope (`youtube.upload`) app to production without Google verification shows the "Google hasn't verified this app" screen; the owner can click Advanced → continue. `[ASSUMED]` that this is acceptable for a single self-owned account and that token lifetime is unaffected; the docs page states no production expiry. Verification (demo video, privacy policy, homepage) is optional for now; do not block Phase 1 on it. Surface this in the status doc.

### Pitfall 3: Public-test proof false positives
Check, via `youtube.videos.list({part:'status', id})`: `status.privacyStatus === 'public'` AND `status.uploadStatus` is `uploaded`/`processed` (poll until `processed`), no `rejectionReason`/`failureReason`. Also fetch the watch URL anonymously (no auth) and expect HTTP 200 - an additional proof it is public. Then `videos.delete` (needs the same scope `youtube` or `youtube.force-ssl`; `youtube.upload` alone may NOT permit delete - request `https://www.googleapis.com/auth/youtube` (broader, accepted by insert per docs) `[ASSUMED for delete scope; verify with first run]`). Note Shorts classification requires ≤3 min and vertical; the test video qualifies. Also set `status.selfDeclaredMadeForKids: false` and `status.containsSyntheticMedia: true` (fields listed in the insert doc `[CITED]`; semantics not documented there).

### Pitfall 4: edge-tts blocked or flaky from runner IPs
`edge-tts` is unofficial; 403 or WebSocket failures from cloud IPs are reported. Local run works `[VERIFIED]`, runner not yet tested. **How to avoid:** the benchmark workflow includes an explicit "tts-smoke" step (synthesize 1 sentence, assert ≥N word boundaries and audio bytes>0) executed before the render; its pass/fail is recorded. Record result in the benchmark doc; if it fails ≥ 2 of 3 consecutive runs (and at different times), trigger D-07 (Kokoro). Use `p-retry` (3 attempts). 7.4.2 includes WebSocket early-close detection `[CITED: CLAUDE.md]`.

### Pitfall 5: Chrome/fonts/memory in CI
Install the apt list below; `ensureBrowser()` or first render downloads Chrome Headless Shell (cache the browser dir; exact path `[ASSUMED]` `node_modules/.remotion` - confirm in the first run log). Timeouts: raise `timeoutInMilliseconds`; fonts fetched over network can cause timeouts.

### Pitfall 6: Trailing punctuation lost in WordBoundary text
See Summary; align by index to script tokens and assert counts. Numbers like "5%" are a single boundary with long duration - acceptable. A script containing words edge-tts splits/merges differently (hyphen/slash) breaks the 1:1 count: the fixture should include a hyphenated term ("Dunning-Kruger", verified single token) and the count assertion should tolerate by falling back to edge tokens + warning.

### Pitfall 7: Meta/TikTok app mode
Meta apps in Development mode can only act on accounts with a role on the app (admin/developer/tester), which is fine for the owner's own account; publishing to your own account in dev mode generally works for admins `[ASSUMED - not verified]`. Advanced Access (needed for non-role users) requires App Review - not needed for an owner-only channel. TikTok unaudited = private-only posts `[CITED: developers.tiktok.com/doc/content-posting-api-get-started]`.

## Code Examples

### YouTube test upload (Node)
```ts
// Source: googleapis YouTube v3 insert [CITED: developers.google.com/youtube/v3/docs/videos/insert]
import {google} from 'googleapis'; import fs from 'node:fs';
const auth = new google.auth.OAuth2(process.env.YT_CLIENT_ID, process.env.YT_CLIENT_SECRET);
auth.setCredentials({refresh_token: process.env.YT_REFRESH_TOKEN});
const yt = google.youtube({version: 'v3', auth});
const {data} = await yt.videos.insert({
  part: ['snippet', 'status'],
  requestBody: {
    snippet: {title: 'Phase 1 render test #Shorts', description: 'pipeline test', categoryId: '27'},
    status: {privacyStatus: 'public', selfDeclaredMadeForKids: false, containsSyntheticMedia: true},
  },
  media: {body: fs.createReadStream('out/short.mp4')},
});
// poll videos.list part=status until uploadStatus==='processed'; assert privacyStatus==='public'
// fetch(`https://www.youtube.com/watch?v=${id}`) status 200; then yt.videos.delete({id})
```
Quota: 1 unit/upload in the Video Uploads bucket, 100/day `[CITED]` (older docs said 1600 units; if the live response shows quota errors, record it).

### One-time refresh-token bootstrap (local)
`scripts/oauth-bootstrap-youtube.mjs`: create `OAuth2(clientId, secret, 'http://127.0.0.1:53682/callback')` (Desktop-app client type, loopback redirect), `generateAuthUrl({access_type:'offline', prompt:'consent', scope:[youtube scope]})`, listen once on that port, exchange code, print the refresh token to the terminal only (never write to disk). The user pastes it into GitHub Secrets via `gh secret set YT_REFRESH_TOKEN`. Secrets: `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`. Include `.gitignore` for `.env*`, `*.token*`, and a gitleaks-style grep step in CI.

### GitHub Actions render job (skeleton)
```yaml
name: render-bench
on: {workflow_dispatch: {inputs: {concurrency: {default: '4'}}}}
jobs:
  render:
    runs-on: ubuntu-24.04
    timeout-minutes: 45
    steps:
      - uses: actions/checkout@v4          # verify current major when writing
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: {node-version: 22, cache: pnpm}
      - uses: actions/setup-python@v5
        with: {python-version: '3.12'}
      - run: |
          sudo apt-get update
          sudo apt-get install -y ffmpeg libnss3 libdbus-1-3 libatk1.0-0 libasound2t64 libxrandr2 \
            libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libgbm-dev libcups2 libcairo2 \
            libpango-1.0-0 libatk-bridge2.0-0
      - run: pnpm install --frozen-lockfile && pip install edge-tts==7.4.2
      - uses: actions/cache@v4
        with: {path: node_modules/.remotion, key: chrome-${{ hashFiles('pnpm-lock.yaml') }}}   # path to be confirmed
      - run: python scripts/tts_smoke.py          # records edge-tts reachability
      - run: /usr/bin/time -v -o bench/time.txt pnpm --filter pipeline render --props fixtures/props.75s.json --out out/short75.mp4 --concurrency ${{ inputs.concurrency }}
      - run: node scripts/collect-bench.mjs       # nproc, free -m, ffprobe, Max RSS, elapsed -> bench/benchmark.json
      - uses: actions/upload-artifact@v4
        with: {name: short-mp4, path: out/*.mp4, retention-days: 7}
```
apt list verified for 24.04 `[CITED: remotion.dev/docs/miscellaneous/linux-dependencies]` (glibc ≥2.35 satisfied). Public-repo `ubuntu-24.04` = 4 vCPU / 16 GB / 14 GB SSD `[CITED: docs.github.com runners reference]`; private = 2 vCPU / 8 GB. Because Remotion's default concurrency is half the threads (cap 8), explicitly benchmark concurrency 2 and 4 via matrix (two runs), record both. `/usr/bin/time -v` reports "Maximum resident set size" (parent process only; Chrome children are not counted → also sample `free -m`/`ps` peak in a background loop `[ASSUMED]` or accept parent RSS + `free` low-watermark). Record: wall seconds, frames, fps-render, peak mem, mp4 size. Target: ≪ 30 min; limits are the 6h job cap and 14 GB disk.
The two-job split (D-10): `publish`/`yt-test-upload` job `needs: render` or a separate `workflow_dispatch` that takes a run-id and uses `actions/download-artifact` with `run-id`/`github-token`.

### Human-action checklist for PUB-05 (put in a `checkpoint:human-action` task)
1. Create the YouTube channel "Psychology Explained" (handle fallback variant). Verify phone verification if prompted (needed for >15 min uploads, not Shorts - `[ASSUMED]`).
2. Google Cloud: new project → enable "YouTube Data API v3" → OAuth consent screen: External, app name, support email, add scope `youtube.upload` (and `youtube` if delete is needed), then click **Publish app** so status = "In production" → Credentials: OAuth client ID type **Desktop app** → download client id/secret.
3. Run `scripts/oauth-bootstrap-youtube.mjs`, `gh secret set` the three secrets. Note the date.
4. Instagram: convert account to Professional (Business/Creator); create/link a Facebook Page; developers.facebook.com → create app (Business type), add Instagram product (API with Facebook Login for Business or Instagram Login); permissions needed: `instagram_content_publish` + `instagram_basic` + `pages_read_engagement` (Facebook Login) or `instagram_business_basic` + `instagram_business_content_publish` (Instagram Login) `[CITED: developers.facebook.com/docs/instagram-platform/content-publishing/]`. Record app ID, mode (Development/Live), which login variant, and whether Page Publishing Authorization (PPA) is required. Open question: Phase 4 STACK.md says resumable upload needs Facebook Login for Business - prefer that variant.
5. TikTok: create account; developers.tiktok.com → register app → add **Content Posting API** product → enable **Direct Post** configuration → request `video.publish` scope → submit the audit (demo video of the pipeline flow, app description). Also consider adding `video.upload` (inbox fallback). Record submission date; unaudited posts are private-only `[CITED]`.
6. Fill `docs/PLATFORM-STATUS.md`.

### `docs/PLATFORM-STATUS.md` format (committed, no secrets)
```markdown
# Platform Status (last updated YYYY-MM-DD)
| Item | State | Date | Evidence | Next check |
|------|-------|------|----------|-----------|
| Registration country | e.g. DE (Creator Rewards DE/FR only - flag if other) | | | |
| YouTube channel | created @handle | | URL | |
| Google OAuth consent | In production / Testing | | screenshot ref, GCP project id | |
| Refresh token issued | date | | | verify >=8 days later |
| YouTube public test | PASS/FAIL: privacyStatus=public, uploadStatus=processed, anon GET 200, quota cost seen | | workflow run URL | |
| Test video deleted | yes | | | |
| Meta app | id, mode, login variant, PPA required? | | | |
| IG account | Professional type, linked Page | | | |
| TikTok app | id, products, scopes | | | |
| TikTok audit | submitted date / status | | | check weekly |
| edge-tts from runner | PASS/FAIL, runs n/3 | | run URLs | |
| 75s render benchmark | wall, peak mem, concurrency | | run URL | |
```

### Deferred verification (criterion 4 second half)
The ">7 days" claim cannot be satisfied inside one working session. Plan: Phase 1 completes with "In production + public upload PASS + token issue date recorded"; add a lightweight `yt-token-check.yml` `workflow_dispatch` (token refresh + `channels.list mine`), run it on day 8+ and update the status doc; track as a verification item for `/gsd-verify-work` rather than blocking execution.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Unverified YouTube projects forced private, 1600 units/upload | Docs say not restricted; 1 unit in uploads bucket, 100/day | current docs | Resolve with live test |
| edge-tts default sentence boundaries | `boundary="WordBoundary"` explicit (7.x) | 7.x | must request |
| Public-repo runners 2 vCPU | 4 vCPU / 16 GB for public repos | current GitHub docs | easier benchmark; private repos still 2/8 |
| Remotion zod 3 | Remotion 4.0.548 uses zod 4.6.7 | current | use zod 4.6.7 |

## Remotion License
Free license covers individuals and teams of ≤3 people (incl. single-person companies), and under it automated renders of any number are allowed without buying renders; "Automators" ($0.01/render, $100/mo min) applies only to the Company License. The license is changing in Remotion 5.0 `[CITED: remotion.dev/docs/license/faq via search, MEDIUM]`. Resolves the STATE.md open item for a solo operator; re-check if headcount or incorporation changes.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | pnpm workspace TS source resolves in Remotion webpack without `webpackOverride` | Structure | Extra bundler config task |
| A2 | Chrome Headless Shell cache path is `node_modules/.remotion` | CI | Cache miss, slower runs only |
| A3 | `youtube.upload` scope alone cannot delete; need `youtube` scope | Pitfall 3 | Delete fails; re-bootstrap token |
| A4 | Unverified-app production consent works for owner without Google verification and tokens don't expire in 7 days | Pitfall 2 | Need verification submission; token expiry |
| A5 | Meta Development-mode apps can publish to own account with app role | Pitfall 7 | Phase 4 needs App Review |
| A6 | Encoded MP4 byte-equality across runs (framemd5 equality is the real bar) | Determinism | Spec says "same video"; frame-level hash suffices |
| A7 | Fonts load from Google at render time (not stated explicitly) | Determinism | May need vendored fonts |
| A8 | vitest/p-retry/tsx are safe (registry/slopcheck only) | Stack | Low |
| A9 | combineTokensWithinMilliseconds ~600-800 gives 1-3 words | Captions | Tune on sample |
| A10 | Peak RSS from `/usr/bin/time` undercounts Chrome children | CI | Misjudged memory headroom |
| A11 | Phone verification not needed for Shorts channel | Checklist | Extra human step |

## Open Questions (RESOLVED)

1. **edge-tts from GitHub runner IPs** - unknown until first CI run; plan includes decision gate for D-07. Recommendation: run the smoke 3 times across the day before concluding. RESOLVED: planned in 01-03 Task 2 (render-bench `tts-smoke` job, 3 attempts, PASS if >=2/3) and 01-03 Task 3 (3 dispatched runs spaced >=30 min, verdict in docs/BENCHMARK.md); decided at the D-07 gate in 01-06 Task 1 (Kokoro + Whisper built only if the verdict is FAIL).
2. **Workspace + Remotion bundling** - verify with a trivial composition first. RESOLVED: planned in 01-07 Task 2 (`renderShort` bundles `packages/video/src/index.ts` consuming `@pe/core` as TS source; fallback `webpackOverride` with `resolve.symlinks: true` + `@pe/core` alias); decided at the 01-07 Task 2 E2E smoke gate (`scripts/e2e-smoke.sh` PASS), outcome recorded in 01-07-SUMMARY (assumption A1).
3. **Which Meta login variant** to select for later resumable upload - recommend Facebook Login for Business per STACK.md; confirm in app dashboard. RESOLVED: planned in 01-04 Task 1 checklist section (E) Meta (select Facebook Login for Business); decided at the 01-04 Task 2 human-action checkpoint where the user confirms the selected variant in the Meta app dashboard, recorded in docs/PLATFORM-STATUS.md by 01-04 Task 3.
4. **Does `videos.delete` work with chosen scope** - confirm on first run. RESOLVED: planned in 01-05 Task 3 (yt-test-upload runs `deleteVideo` after `assertPublic`, using the broad `youtube` scope chosen in 01-04, threat T-01-19); decided at the 01-05 Task 3 live-run gate, where the delete result is recorded in docs/PLATFORM-STATUS.md and 01-05-SUMMARY.
5. **Registration country** (D-15) - ask user which EU country at the checklist. RESOLVED: planned in 01-04 Task 1 checklist section (A) accounts/registration country; decided at the 01-04 Task 2 human-action checkpoint where the user states the country, recorded (and flagged if not DE/FR) in docs/PLATFORM-STATUS.md by 01-04 Task 3.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node 22 | Remotion/pipeline | ✓ via nvm (v22.22.2); default shell is v18.15.0 | 22.22.2 | `nvm use 22` / `.nvmrc` |
| pnpm | workspace | ✗ corepack shim broken locally | — | `corepack enable` under Node 22 or `npm i -g pnpm` |
| Python | edge-tts | ✓ | 3.14.6 (CI: use 3.12) | — |
| ffmpeg/ffprobe | duration, determinism hash | ✓ | 8.1 | — |
| gh CLI | repo create, secrets | ✓ logged in as sulmanpucit | — | — |
| git remote | CI | ✗ none (D-11 creates it) | — | confirm repo name with user |
| edge-tts 7.4.2 | TTS | ✓ installed in a scratch venv, works locally | 7.4.2 | Kokoro (D-07) |
| Network to speech.platform.bing.com from runner | CI TTS | unknown | — | Kokoro |

**Missing, blocking:** none. **Missing with fallback:** pnpm (install), remote (create).

## Validation Architecture

`workflow.nyquist_validation` is `false` in `.planning/config.json`, but the orchestrator asked for this section; included concisely.

| Property | Value |
|----------|-------|
| Framework | vitest 5.1.2 (unit) + shell smoke scripts |
| Config file | none - Wave 0 `vitest.config.ts` at root |
| Quick run | `pnpm vitest run` |
| Full suite | `pnpm vitest run && pnpm pipeline render --fixture && pnpm pipeline verify-determinism` |

| Req | Behavior | Test Type | Command | Exists? |
|-----|----------|-----------|---------|---------|
| AUDIO-01 | ticks→ms conversion, monotonic, count equals script words, punctuation restored | unit | `pnpm vitest run packages/audio` | Wave 0 |
| AUDIO-01 | TtsProvider contract (fake provider satisfies same interface; Edge provider with recorded fixture) | unit | same | Wave 0 |
| RENDER-02 | caption pages are 1–3 words; every page within safe box (pure layout calc) | unit | `pnpm vitest run packages/video` | Wave 0 |
| RENDER-01 | zod schema accepts fixture, rejects bad props | unit | `pnpm vitest run packages/core` | Wave 0 |
| RENDER-01 | output is 1080x1920 h264 yuv420p with audio, duration ≈ audio | smoke | `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,codec_name,pix_fmt` | Wave 0 |
| RENDER-01 | determinism: two renders, equal framemd5 (+ audio md5) | integration | `scripts/verify-determinism.sh` | Wave 0 |
| RENDER-01 | no `Math.random|Date.now|new Date(` in packages/video | lint | `grep -rnE ... packages/video/src` | Wave 0 |
| RENDER-03 | 75s render on runner; benchmark.json produced | CI | workflow `render-bench` | Wave 0 |
| PUB-05 | status doc complete, no secrets committed | manual + grep | human checkpoint; gitleaks-ish grep | manual |
| PUB-05 | public upload asserted via API | CI dispatch | `yt-test-upload.yml` | Wave 0 |
| RENDER-02 | visual safe-zone / readability judgement | manual | human watches sample (success criterion 1), extract stills with ffmpeg for review | manual |

Sampling: quick unit run per commit; full suite plus render at plan end; phase gate before verify-work. Wave 0 gaps: vitest config, fixtures (script + committed mp3 + words JSON), determinism script, `.nvmrc`, `pnpm-workspace.yaml`.

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes (OAuth refresh tokens) | `googleapis` OAuth2; tokens only in GitHub Secrets |
| V3 Session Management | no | — |
| V4 Access Control | minimal | least-privilege scopes (`youtube.upload` where possible); restrict workflow `permissions:` |
| V5 Input Validation | yes | zod validation of fixture/props and edge-tts output |
| V6 Cryptography | no hand-rolled | OAuth libs |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Secret leaked in public repo | Information disclosure | Secrets only in GitHub Secrets; `.gitignore`; bootstrap prints token only; secret-scan grep in CI |
| Supply-chain (typosquat / unpinned) | Tampering | exact pins, lockfile, `--frozen-lockfile`, slopcheck, no `npx --yes` |
| Fork PR runs with secrets | Elevation | upload workflow is `workflow_dispatch` only, no `pull_request_target`; `permissions: contents: read` |
| Token logged | Information disclosure | never `console.log` credentials; Actions masks secrets but don't print derived values |
| Public repo exposes prompts/state | Info disclosure | accepted by D-08 |

## Sources

### Primary (HIGH)
- npm registry queries 2026-12-01 (versions, deps, zod 4.6.7 pins, no postinstall)
- Local run of edge-tts 7.4.2 with `en-US-AvaNeural` (event shape, punctuation stripping) and source inspection of `communicate.py`
- https://www.remotion.dev/docs/captions/create-tiktok-style-captions ; /docs/ssr-node ; /docs/bundle ; /docs/dynamic-metadata ; /docs/renderer/render-media ; /docs/random ; /docs/google-fonts/load-font ; /docs/miscellaneous/linux-dependencies
- https://developers.google.com/youtube/v3/docs/videos/insert ; https://developers.google.com/identity/protocols/oauth2#expiration
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- https://developers.tiktok.com/doc/content-posting-api-get-started ; https://developers.facebook.com/docs/instagram-platform/content-publishing/

### Secondary (MEDIUM)
- https://www.remotion.dev/docs/license/faq (via search summary)
- Safe-zone figures: adaptlypost, ignitesocialmedia, reap.video (via search summary)

### Tertiary (LOW)
- Meta dev-mode publishing behavior; unverified-app consent behavior (A4, A5)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - versions verified against registry; zod resolved
- Architecture: MEDIUM-HIGH - official patterns; workspace bundling untested (A1)
- Pitfalls: MEDIUM - runner-IP behavior and platform onboarding unverified until executed

**Research date:** 2026-12-01
**Valid until:** 2026-12-15 (Remotion releases fast; re-check pins if planning slips; platform consoles change often)
