# Phase 2: Content Engine & Audio (Local Dry Run) - Research

**Researched:** 2026-12-02
**Domain:** LLM script + fact-check pipeline, citation verification, variation/similarity engine, 3D clay scenes on @remotion/three, audio mix/loudness, QA gate, dry-run orchestration
**Confidence:** MEDIUM-HIGH (stack/APIs verified live; thresholds, render-time-on-runner, and music Content ID risk are estimates flagged below)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01: Every scene is a 3D clay set.** Scenes use @remotion/three, pinned to 4.0.548 like every other @remotion/* package, and are built only from primitives. Each scene has a slow camera move seeded by the video seed. Captions, label pills and count-ups from quick task 261202-miv sit on top as independent overlay layers. The flat icon scene style stays only as the code fallback. It is not a creative option.
- **D-02: Scenes show everyday objects and simple figures.** Objects include chair, table, phone, cup, door and desk. Figures are faceless "pill people": a round head, a capsule body and simple limbs, posed to act out behaviours such as standing up or pushing a chair in. No faces or expressions.
- **D-03: Launch with 12 scene types.** Each is a reusable set (for example "table and chair" or "phone on a desk") that scripts select by metaphor. Twelve is well above VAR-01's minimum of 6.
- **D-04: The palette rotates per video.** There are 3-4 named palettes, at least one warm pastel and one dark moody, and the variation engine chooses one per video as part of VAR-01. Every palette must keep white captions, with their soft shadow, above the contrast threshold in the QA gate.
- **D-05: Renders must still fit the runner.** The 75s worst case must stay within the Phase 1 runner limits at concurrency 2, so re-benchmark it once the 3D scenes are in. The determinism contract still applies: no unseeded randomness, and output is identical at equal concurrency.
- **D-06: The voice chain is Brian, then Ryan, with no Kokoro.** Brian = ElevenLabs via fal `fal-ai/elevenlabs/tts/eleven-v3`, voice "Brian". Ryan = automatic fallback, edge-tts `en-GB-RyanNeural` at +12%. Kokoro dropped. AUDIO-03 reworded to "edge Ryan is the automatic fallback when fal/ElevenLabs fails" (already built in quick 261202-lxl). If both voices fail, the run fails closed with a clear error.
- **D-07: A fallback day still publishes.** If Ryan is used, the video goes out with Ryan and the fallback is logged in run metadata and summary. The voice used is recorded on every video.
- **D-08: Scripts aim for about 680 characters of narration** (~45s with Brian on v3). SCRIPT-02 hard cap stays at 60s.
- **D-09: Music comes from a curated CC0 pack of about 15 tracks**, committed to the repo with a `licenses.json` manifest (source URL, licence, proof per track). Nothing fetched at runtime. Tracks rotate, seeded per video, and must not repeat within the last N videos.
- **D-10: Mood is curious lo-fi** (light, playful, soft plucks, gentle beat). Music ducked under narration; final mix targets about -14 LUFS (RENDER-04).
- **D-11 / D-11a / D-11b: Research agents built the topic backlog; owner approved it** (`02-topic-backlog-draft.json`, ~74% relatable social/emotional + ~26% curious habits, 8 series). It becomes the seeded backlog for TOPIC-01; the draft's "Top 10" is launch order. Titles are questions. Every topic carries core concept (TOPIC-02), series tag (TOPIC-03), >=1 verified source, evidence label. Nothing copied from MindFrame.
- **D-12: Tone is honest, light hedging.** "Research shows" only for robust findings; "one study found"/"psychologists think" for weaker ones. Never "science proves". Evidence is not labelled on screen. Implements FACT-04 through narration wording.
- **D-13: Skills researched; installed only after owner approval** (paper-lookup, scientific-critical-thinking, threejs-materials, threejs-lighting are already present in `.claude/skills/`).
- **D-14: Emotional topics stay, handled with care.** Framed as normal human behaviour, never pathology, never advice. Every video description includes the standard line "General psychology, not medical advice."
- **D-15: Myth-busting topics stay; the fact-checker allows debunk framing.** A topic on the myth denylist passes only when the script clearly debunks the myth. If the myth is stated or implied as true, the script is rejected.
- **D-16: On-screen text, titles and descriptions use US spelling and $ for currency.**

### Claude's Discretion
- How AUDIO-02 timing is validated (fal already returns word timings, so Whisper may become a lightweight sanity check instead of an alignment step).
- Narrative archetypes (>=4), hook-pattern library details, how the similarity gate works (n-gram or embedding, and its threshold).
- How the scene-type schema maps to script metaphors, and how camera moves are designed.
- Fact-check pipeline details: adversarial Haiku prompt, Crossref/Semantic Scholar lookup, myth denylist seeded from PITFALLS.md Pitfall 5, capped rewrite loop that fails closed.
- QA gate thresholds and check order.
- YouTube metadata format: title under 100 chars, 3-5 hashtags, description with verified sources and the series tag.

### Deferred Ideas (OUT OF SCOPE)
- Kokoro offline voice (dropped, D-06).
- On-screen evidence-strength labels (not chosen, D-12).
- AI-generated music via fal (not chosen, D-09).
- Publishing, orchestration, state branch, alerting = Phase 3. Weekly topic replenishment (TOPIC-04) = Phase 4.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TOPIC-01 | Next topic from seeded 60+ backlog, status queued/used/rejected | `data/topics.json` seeded from the approved draft (81 topics today), `TopicStore` + Top-10 launch order, see Topic & State |
| TOPIC-02 | Reject used slug or concept (exact + semantic) | explicit `conceptKey` + token-Jaccard guard; verified max pair Jaccard in backlog = 0.5 (false positive) so use exact key + 0.6 guard |
| TOPIC-03 | Series tag in metadata | `series` field carried into metadata.json, description, hashtag map |
| SCRIPT-01 | Structured JSON script via claude-haiku-5-5 | `messages.parse` + `zodOutputFormat`; flat all-required LLM schema mapped to internal ScriptSchema |
| SCRIPT-02 | ~45s script, hard cap 60s | 680-char target band (600-760), hard reject >880 chars pre-TTS; post-TTS audio <= 57s |
| SCRIPT-03 | Hook text+voice at frame 0, payoff | fal word 0 starts at 0 ms (verified), QA frame-0 check, archetype skeleton enforces payoff beat |
| SCRIPT-04 | No medical/diagnostic claims or therapy advice | deterministic clinical-term/advice regex + checker `medical` issue type |
| FACT-01 | Separate adversarial Haiku call: pass/rewrite/reject | second `messages.parse` call, hostile-reviewer prompt, closed-world source list + abstracts |
| FACT-02 | Myth denylist, reject/reframe | `data/myth-denylist.json` with `debunkAllowed` mode (D-15), keyword pre-filter + checker stance |
| FACT-03 | Named studies verified via Crossref/S2 | Crossref client (existence, title ratio, year, retraction); live-verified 118/118 backlog DOIs |
| FACT-04 | Evidence-strength label per claim reflected in narration | per-claim `evidence` enum + deterministic hedging/banned-phrase lint |
| FACT-05 | Capped rewrite loop, fail closed | max 3 attempts, exit code 10, `cleared:false` |
| FACT-06 | Verified sources in description | description builder uses only claims' verified `source_index` records |
| VAR-01 | Seeded variation engine (archetype >=4, scene comps >=6, layout, accent, pacing) frozen into props | `VariationPlan` pure function in core, mulberry32 from sha-style seed hash |
| VAR-02 | No archetype+layout combo within last N | history window N=6 default, 5 archetypes x 4 layouts |
| VAR-03 | Rotating hook library, logged | 6 hook patterns, not same as last 3, logged in history |
| VAR-04 | Similarity gate vs last 20-30 scripts | word-trigram Jaccard + sentence-opener skeleton overlap; baseline unrelated scripts = 0.006 |
| VAR-05 | Some videos loopable ending | `loop` flag chosen by engine ~30%, closing line grammatically open, visual camera loop |
| AUDIO-02 | Word timings validated/aligned so captions stay in sync | NOT Whisper: silencedetect snap + sanity validator. Fixture evidence: fal starts sentence-initial words ~0.5s early (14/137 words) |
| AUDIO-03 | Fallback voice automatic (reworded D-06) | already built (`synthesizeWithFallback`); Phase 2 adds run-metadata recording + dry-run test |
| AUDIO-04 | CC0 music bed, committed, manifested, ducked | `assets/music` + `licenses.json`; ffmpeg premix with sidechaincompress, seeded track |
| RENDER-04 | QA gate: duration, resolution, audio, caption count/overflow, contrast, loudness (-14 LUFS) | QA module of 9 checks, thresholds table; negative-test fixtures via ffmpeg lavfi |
| META-01 | Title <100, description with sources, 3-5 hashtags | deterministic builder (no LLM call), US spelling, no `<`/`>` |
| OPS-08 | Dry-run mode renders without publishing | `pipeline dry-run` command, never imports publishers, writes `cleared` flag |
</phase_requirements>

## Summary

Phase 2 is mostly orchestration of pieces that are now verified to work: `@remotion/three` 4.0.548 + `three` 0.187.0 + `@react-three/fiber` 9.8.2 render a clay-looking scene on headless Chrome with `--gl=swangle` (software ANGLE/SwiftShader), deterministically (two renders produced identical framemd5 locally); Anthropic `claude-haiku-5-5` supports structured output via `messages.parse` + `zodOutputFormat` (zod 4.6.7 is inside the SDK's peer range); Crossref resolves every one of the 118 unique backlog DOIs with matching titles and years; and ffmpeg `sidechaincompress` + two-pass `loudnorm` hit -14.2 LUFS / -1.5 dBTP on a test mix and survive AAC re-encode (-14.2 / -1.4).

Three findings change what the plan should assume. (1) **fal/ElevenLabs word timings are early on sentence-initial words**: on the Brian `short45` fixture 14 of 137 words have their start inside a detected silence, the speech actually starting up to about 0.5 s later. Captions and scene cuts therefore fire early. A `silencedetect` snap fixes it deterministically, so Whisper is not needed (AUDIO-02). (2) **Contrast is a design problem, not just a check**: white captions on a warm-pastel 3D scene fail contrast, and the existing fixed dim-caption grey `#8C93A0` can vanish on mid-tone backgrounds, so palettes must define their own caption scrim and dim colour. (3) **Fact-check circularity is avoided by closed-world sourcing**: the approved backlog already has verified DOIs, so the script may cite only those sources, each re-verified through Crossref and grounded for the checker with its abstract.

**Primary recommendation:** Build the phase as seven stage modules behind one `pipeline dry-run` command (topic, plan, script+fact loop, audio, 3D render, QA, metadata), keep LLM-facing schemas flat and all-required, render everywhere with `gl: "swangle"` at concurrency 2, replace Whisper with an acoustic snap/validate step, premix audio in ffmpeg (duck + two-pass loudnorm) so Remotion just plays one file, and make QA measure the final MP4.

## Architectural Responsibility Map

(This is a local/CI CLI pipeline, so the tiers are pipeline stages, not web tiers.)

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Topic selection, dedupe, history | Node pipeline (`packages/state`, new `packages/content`) | repo JSON files | Pure logic over JSON; Phase 3 moves files to `state` branch |
| Script generation + adversarial check | Node pipeline -> Anthropic API | Crossref/OpenAlex HTTP | Network + secrets live only in Node, never in the Remotion bundle |
| Variation plan, similarity gate | `packages/core` (pure, seeded, no Node imports) / content package | -- | Plan is frozen into render props; core is bundled by Remotion so must stay pure |
| TTS + timing snap + music premix | Node pipeline (`packages/audio`) + system ffmpeg | python edge-tts | Existing provider chain; ffmpeg is the audio workhorse |
| 3D clay scenes, camera, overlays | Remotion composition (`packages/video`, Chrome/WebGL) | -- | Frame-driven React; all animation from `useCurrentFrame()` |
| Caption overflow measurement | Chrome (`calculateMetadata`/composition context) | Node reads `composition.props` | `measureText` only works in a browser, not Node |
| QA gate | Node (`packages/qa` or `apps/pipeline`) over final MP4 + props | ffprobe/ffmpeg | Must judge the artifact, not the inputs |
| Metadata (title/description/hashtags) | Node, deterministic template | -- | No LLM needed; guarantees US spelling, disclaimer, sources |

## Standard Stack

### Core (new in Phase 2)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@remotion/three` | 4.0.548 (exact) | `ThreeCanvas` bridge | Official; peer `three >=0.137`, `@react-three/fiber >=8`; same version as all @remotion/* [VERIFIED: npm registry, published 2026-11-30] |
| `three` | 0.187.0 (exact) | WebGL scene graph | Latest; `three/addons/geometries/RoundedBoxGeometry.js` present [VERIFIED: local install, npm registry] |
| `@react-three/fiber` | 9.8.2 (exact) | React renderer for three | Peer `react >=19 <19.4`; repo has react 19.1.10 [VERIFIED: npm registry; render tested locally] |
| `@types/three` | 0.187.0 (dev) | Types | Matches three [VERIFIED: npm registry] |
| `@remotion/layout-utils` | 4.0.548 (exact) | `measureText`/`fitText` for caption overflow | Official; BROWSER ONLY [CITED: remotion.dev/docs/layout-utils/measure-text] |
| `@anthropic-ai/sdk` | 1.16.0 (exact; CLAUDE.md lists 1.15.0, 1.16.0 published 2026-12-01) | Claude client | `messages.parse`, `@anthropic-ai/sdk/helpers/zod`; peer `zod ^3.25 \|\| ^4` [VERIFIED: npm registry] |

Add every new `@remotion/*` to root `package.json` `pnpm.overrides` and to `scripts/check-remotion-pins.mjs` (pin gate).

### Already present, reuse
`zod` 4.6.7, `p-retry` (in `@pe/audio`), `lucide-react` (IconScene fallback), `@remotion/captions`, `@remotion/google-fonts`, `vitest` 5.1.2, `tsx`.

### Supporting
| Tool | Version | Purpose | When to Use |
|------|---------|---------|-------------|
| ffmpeg/ffprobe (system) | local 8.1; Ubuntu 24.04 apt ~6.1 | `sidechaincompress`, `loudnorm`, `ebur128`, `silencedetect`, `volumedetect`, frame extraction | Always; filters confirmed present locally [VERIFIED: ffmpeg -filters] |
| Crossref REST | n/a | DOI existence, title/year, retraction | FACT-03 primary |
| OpenAlex `/works/doi:` | n/a | Abstract grounding for the checker (single-entity lookups free) | Best effort |
| Semantic Scholar `/graph/v1/paper/DOI:` | n/a | Crossref fallback (429s without key) | Only on Crossref failure |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Whisper alignment | `silencedetect` snap + sanity validator | Whisper adds cmake build + ~75 MB model + 20-60 s CI, and re-introduces mis-transcription of psych terms; the real defect (early sentence starts) is fixed more cheaply by silencedetect |
| Embedding similarity | word-trigram Jaccard + opener-skeleton overlap | Embeddings need a paid API or a ~25 MB local model plus runtime; n-gram catches the actual risk (templated phrasing) at zero cost |
| `@react-three/drei` | plain three + r3f | drei `Environment`/loaders fetch remote assets (non-deterministic, delayRender timeouts); not needed for primitives |
| Remotion `<Audio volume={fn}>` ducking | ffmpeg premix | Premix keeps one measurable file, makes -14 LUFS exact, keeps Remotion pure |
| Haiku checker | Sonnet 5.5 checker ($2/$10 per MTok) | ~$0.03/day; stronger independent review. FACT-01 says Haiku, so default Haiku with `FACTCHECK_MODEL` override (see Open Questions) |

**Installation:**
```bash
source ~/.nvm/nvm.sh && nvm use 22 >/dev/null
pnpm --filter @pe/video add --save-exact @remotion/three@4.0.548 three@0.187.0 @react-three/fiber@9.8.2
pnpm --filter @pe/video add -D --save-exact @types/three@0.187.0
pnpm --filter @pe/video add --save-exact @remotion/layout-utils@4.0.548
pnpm --filter @pe/pipeline add --save-exact @anthropic-ai/sdk@1.16.0   # or the new content package
# then add the new @remotion/* names to root pnpm.overrides + scripts/check-remotion-pins.mjs
```

**Version verification:** run 2026-12-02 against registry: `@remotion/three@4.0.548` (2026-11-30), `three@0.187.0` (2026-10-30), `@react-three/fiber@9.8.2` (2026-10-21), `@types/three@0.187.0`, `@remotion/layout-utils@4.0.548` (2026-11-30), `@anthropic-ai/sdk@1.16.0` (2026-12-01).

## Package Legitimacy Audit

| Package | Registry | Age | Downloads (wk) | Source Repo | slopcheck | Disposition |
|---------|----------|-----|----------------|-------------|-----------|-------------|
| @remotion/three | npm | years (official) | 383K | github.com/remotion-dev/remotion | [OK] | Approved |
| three | npm | 14 yrs | 39.2M | github.com/mrdoob/three.js | [OK] | Approved |
| @react-three/fiber | npm | years | 8.9M | github.com/pmndrs/react-three-fiber | [OK] | Approved |
| @types/three | npm | years | n/a | DefinitelyTyped | [OK] | Approved |
| @remotion/layout-utils | npm | years (official) | n/a | github.com/remotion-dev/remotion | [OK] (note: "-utils" name heuristic, established official package) | Approved |
| @anthropic-ai/sdk | npm | years (official) | 71.5M | github.com/anthropics/anthropic-sdk-typescript | [OK] | Approved |

Method: `slopcheck scan <pkg> --pkg npm` (slopcheck 0.6.1) plus `npm view <pkg> scripts.postinstall` (empty for all six). **Warning for the planner:** do NOT use `slopcheck install ...`; it runs `pip install` on the names (I triggered one failed `pip install three` by accident). Use `scan --pkg npm` only.
**Packages removed due to slopcheck [SLOP]:** none. **Packages flagged [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
pipeline dry-run [--topic slug] [--date D] [--seed S] [--no-state]
   |
   v
[1 TopicStore: data/topics.json] --select next queued (Top-10 order, then series rotation)--> topic{slug,concept,series,sources[],evidence}
   |   skip if slug/conceptKey in history (TOPIC-02)
   v
[2 VariationPlan (pure, seeded): archetype, hookPattern, loop?, layout, palette, pacing, accent, sceneShortlist(6), musicTrack]
   |   constrained by data/history.json window (VAR-02/03)
   v
[3 Script loop  (max 3 attempts) ]-------------------------------------------+
   |  3a Haiku script (structured)  <- topic + CLOSED source list + plan      |
   |  3b deterministic lint: length, chars, banned phrases, medical, denylist |
   |  3c Citation verify (Crossref -> S2 fallback; OpenAlex abstract)         |
   |  3d Adversarial Haiku check: pass | rewrite(issues) | reject             |
   |  3e Similarity gate vs last 30 scripts                                  |
   |  any fail -> feed issues back (rewrite) ; exhausted -> EXIT 10/11 -------+--> cleared:false, no TTS spend
   v
[4 Audio]  TTS (fal Brian -> edge Ryan) -> timing snap/validate (AUDIO-02) -> music pick -> ffmpeg premix (normalize, sidechain duck, 2-pass loudnorm) -> mix.m4a
   v
[5 Props] buildVideoProps(script, snappedWords, dur) + plan (palette, scene types, cameras) frozen
   v
[6 Render] bundle -> selectComposition(gl swangle; calculateMetadata measures captions in Chrome) -> renderMedia(gl swangle, conc 2)
   |         one ThreeCanvas: <Sequence layout="none"> per scene -> clay set + seeded camera ; DOM overlays above (callouts, hook, captions)
   v
[7 QA gate] ffprobe + ebur128 + silencedetect + frame sampling + props checks -> qa.json  (fail -> EXIT 12)
   v
[8 Metadata] title/description(sources, series, disclaimer, AI line)/hashtags -> metadata.json ; history.json append ; run.json{cleared, voice, fallback}
```

### Recommended Project Structure
```
data/
  topics.json              # seeded from approved draft (queued/used/rejected + conceptKey)
  history.json             # append-only run records {mode: dry|published}
  myth-denylist.json       # + clinical/advice terms
  citation-cache.json      # Crossref results, 30-day TTL
assets/music/*.mp3 + licenses.json + proof/
packages/core/src/         # + variation.ts (plan), rng.ts, palettes.ts, sceneTypes.ts, schemas (extended)
packages/content/          # NEW (Node): topics, prompts, scriptGen, lint, citations, factcheck, similarity, metadata
packages/audio/src/        # + snap.ts (AUDIO-02), music.ts, mix.ts, loudness.ts
packages/video/src/scenes3d/  # ClayStage, sets/*.tsx (12), figures/PillPerson.tsx, rigs.ts, materials.ts, lights.tsx
packages/qa/               # NEW: checks/*.ts, runQa.ts
apps/pipeline/src/commands/dry-run.ts (+ topic-next, script, factcheck, mix, qa for stage debugging)
```
Keep Node-only code out of `core` and `video` (Remotion bundles them; `check-no-unseeded-random.sh` scans `packages/video/src` and `packages/core/src` for `Math.random|Date.now|new Date(|performance.now`).

### Pattern 1: Single ThreeCanvas, scenes as layout-none Sequences, frame-driven camera
**What:** one WebGL context for the whole video (a context per scene risks mount cost and the browser context limit), each scene a `<Sequence layout="none">`; camera position/lookAt are pure functions of the local frame and the seeded rig.
**Example:**
```tsx
// Source: Remotion 3d rules (plugin 4.0.548 remotion-markup/3d.md) + local spike (renders verified)
import { ThreeCanvas } from "@remotion/three";
import { Sequence, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import * as THREE from "three";

export const ClayStage: React.FC<{ scenes: SceneProp[]; palette: Palette }> = ({ scenes, palette }) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows="variance" gl={{ antialias: true }}
      camera={{ fov: 35, position: [0, 2.2, 6] }}>
      <color attach="background" args={[palette.bg]} />
      <hemisphereLight args={[palette.sky, palette.ground, 0.9]} />
      <directionalLight position={[4, 6, 3]} intensity={2.2} castShadow
        shadow-mapSize={[1024, 1024]} shadow-radius={8} shadow-blurSamples={16} shadow-bias={-0.0005}
        shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} />
      {scenes.map((s) => (
        <Sequence key={s.id} from={s.fromFrame} durationInFrames={s.durFrames} layout="none">
          <SceneSet type={s.type} palette={palette} rig={s.rig} />
        </Sequence>
      ))}
    </ThreeCanvas>
  );
};
// camera rig inside a scene: const f = useCurrentFrame(); const t = interpolate(f,[0,dur],[0,1],{easing:Easing.inOut(Easing.cubic)});
```
The camera must be moved inside a component that calls `useThree()` + sets `camera.position/lookAt` from `useCurrentFrame()` each render (no `useFrame`). **Whether `shadows="variance"` is the exact r3f 9.8.2 prop value was not tested; the tested path was `onCreated={({gl}) => gl.shadowMap.type = THREE.VSMShadowMap}`. Use that tested path.** [VERIFIED: local spike stills, VSM gives clean soft shadow edges; PCFShadowMap shows dithered edges]

### Pattern 2: Render options (identical locally and in CI)
```ts
// Source: remotion.dev/docs/gl-options + local spike
const chromiumOptions = { gl: "swangle" as const };
const composition = await selectComposition({ serveUrl, id: "Short", inputProps: props, chromiumOptions });
await renderMedia({ composition, serveUrl, codec: "h264", chromiumOptions, concurrency: 2, /* existing options */ });
```
Edit `packages/render/src/index.ts` (currently passes no `gl`). `angle` (GPU/Metal on a Mac) renders ~4x faster locally but produces different pixels than `swangle`; a local-`angle` render does not match CI. Use `swangle` everywhere so the dry run is the production render. [VERIFIED: local; angle vs swangle framemd5 differ]

### Pattern 3: LLM calls (script + checker)
```ts
// Source: platform.claude.com/docs/en/build-with-claude/structured-outputs ; effort doc
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
const client = new Anthropic({ maxRetries: 3, timeout: 60_000 }); // key from ANTHROPIC_API_KEY only
const res = await client.messages.parse({
  model: "claude-haiku-5-5",
  max_tokens: 8000,                       // thinking tokens count toward max_tokens
  output_config: { format: zodOutputFormat(ScriptLlmSchema), effort: "medium" },
  system, messages: [{ role: "user", content: userPrompt }],
});
if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens" || !res.parsed_output) throw new LlmUnusable(res.stop_reason);
```
Rules: LLM-facing schemas are **flat, every field required, enums for choices, no `z.record`**, no reliance on `.min/.max` (the helper strips them, adds them to descriptions, and validates locally; a local violation counts as a failed attempt). Limits: <=24 optional params and <=16 union-typed params per request; use sentinel values (`callout_kind: "none"`) instead of optional/nullable. Enum casing is not guaranteed, compare case-insensitively. First request with a new schema pays grammar-compile latency (cached 24 h). [CITED: structured-outputs doc]
Models: `claude-haiku-5-5` (1M ctx, adaptive thinking, default effort `medium`; supports `low..max`); set effort explicitly (generation `medium`, checker `high`). Do not send `thinking: disabled` at `xhigh/max`. Output cannot be made deterministic (no seed), so **cache each stage's JSON under the runId** and make re-render reuse `script.json` (`--reuse`).

### Pattern 4: Fact-check = closed world + external verification + adversarial review
1. **Closed source list:** the prompt includes the topic's verified sources as `[0]..[n]` records (authors, year, title, venue, abstract if available). Script claims must carry `source_index` (or `-1` for general/uncited framing). Any named study, author, or year in narration that does not map to a listed source fails the deterministic lint (4-digit year regex, `et al`, capitalised surname match against source authors).
2. **Crossref verify each cited source** (existence, title ratio, year, retraction). Cache in `data/citation-cache.json`; fail closed only if no valid cache and API down.
3. **Adversarial Haiku call** (separate request, hostile "find why this is a myth/overclaim/failed replication" framing; sees script + claims + source records + denylist + hedging rubric) returns `verdict: pass|rewrite|reject` plus typed issues (`myth|fabricated_source|source_mismatch|overclaim|causal_leap|medical|hedging`), per-claim `supported` and `label`.
4. **Deterministic gates override the LLM**: denylist hit without (`debunkAllowed` AND topic myth-check AND checker `stance == "debunks"`) => reject; medical/advice regex => reject/rewrite; label-vs-wording lint.
5. **Loop:** attempts = 3 total (1 generate + 2 rewrites). `rewrite` feeds the issue list back into generation. `reject` (myth asserted, medical, retracted source) does not retry; it marks the topic `rejected` with reason and exits 10. Never write `cleared:true` unless every gate passed. [ASSUMED: cap of 3; tune]
6. Treat Crossref/OpenAlex strings as untrusted data inside delimited blocks in the prompt (prompt-injection hygiene).

### Pattern 5: Variation engine (pure, seeded, history-constrained)
`seed = hash(date + slug)` -> `mulberry32`. Choose in order, each excluding recent history: archetype+layout (VAR-02 window N=6), hookPattern (not in last 3), palette (not in last 2), musicTrack (not in last 8), loop (~30%, never two in a row), pacing (beat count 5-7, tail), accent (from palette), `sceneShortlist` = 6 of the 12 sets minus the previous video's sets. The LLM then picks each beat's `scene_type` from the shortlist; a validator requires >=4 distinct sets and no set used >2 times. Freeze the plan into `plan.json` and render props. [ASSUMED: all numbers are starting values]

**Archetypes (>=4, proposed 5):** (1) *myth-flip* (belief -> reversal; needs a debunk-safe or robust source), (2) *you-do-X-because-Y* (three short reasons), (3) *experiment story* (one named study: setup, result, so-what; requires >=1 robust/mixed source), (4) *scenario -> mechanism -> reframe* (second-person micro-scene; best for speculative topics such as the chair), (5) *countdown* (three numbered reasons with count-up callout).
**Hook patterns:** contradiction, question, scenario, "nobody tells you", number, confession-style ("you've done this and never asked why"). Log `hookPattern` per video.
**Layouts (stage framing):** centered hero, left-third, right-third, high-angle tilt. **Camera rigs:** slow orbit, dolly-in, dolly-out, crane-down, truck-left, truck-right.
**Loopable ending (VAR-05):** closing sentence ends mid-thought (no terminal period; ends with a dash/colon/ellipsis, e.g. "...and the next time you stand up from a table, notice:") so it flows into the hook ("Why do people push their chair in?"); set `tailMs` ~0, final camera pose = first pose of scene 0. Lint: loop videos' last token has no `.?!`; non-loop videos' last token does.

**Scene types (12, proposed):** `table-chair`, `phone-desk`, `kitchen-counter` (cup, counter, optional pet), `door-threshold`, `two-figures-bench`, `crowd-field` (one highlighted), `network-nodes`, `lone-window`, `path-loop` (habit-loop track), `pet-corner`, `desk-laptop`, `comparison-podium` (self vs others). All geometry from Box/RoundedBox/Capsule/Sphere/Cylinder/Lathe/Torus; pill-person = Capsule body + Sphere head + Capsule limbs with joint angles from keyframes via `interpolate`/`spring`. No textures, no external assets, no drei (fully procedural = deterministic and no `delayRender`).

### Pattern 6: Audio chain (premix in ffmpeg, Remotion plays one file)
```bash
# 1 normalize narration to -16 LUFS (single pass is fine here), 2 duck music with sidechain, 3 mix, 4 measure + 2nd-pass loudnorm
ffmpeg -y -i narration.mp3 -i music.mp3 -filter_complex \
 "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I=-16:TP=-2:LRA=7,asplit=2[n][sc];
  [1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=start=${OFF}:duration=${DUR},asetpts=PTS-STARTPTS,volume=0.35,afade=t=in:d=0.5,afade=t=out:st=${FADE_ST}:d=1.5[m];
  [m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350[d];
  [n][d]amix=inputs=2:normalize=0:duration=first,apad=pad_dur=0.6[mix]" -map "[mix]" mix.wav
# measure
ffmpeg -hide_banner -nostats -i mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -   # parse JSON block from stderr
# apply linear second pass with measured_I/TP/LRA/thresh/offset, then encode
ffmpeg -y -i mix.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=..:measured_TP=..:measured_LRA=..:measured_thresh=..:offset=..:linear=true" -ar 48000 -c:a aac -b:a 192k mix.m4a
```
Locally verified on a stand-in mix: single-pass dynamic loudnorm gave -14.65; the two-pass linear result measured **-14.2 LUFS / -1.5 dBTP, and -14.2 / -1.4 after AAC**. Accept window in QA: I in [-15,-13], TP <= -1.0. Remotion's `<Audio src={staticFile(props.audioFile)}>` in `Short.tsx` already plays one file; point `audioFile` at the mix and copy it into the render `publicDir` (extend `apps/pipeline/src/commands/render.ts`). [VERIFIED: local ffmpeg 8.1; CI ffmpeg 6.1 has the same filters]

### Pattern 7: Timing snap + sanity validator (AUDIO-02)
```ts
// Evidence (fixtures/short45, Brian): 14/137 word midpoints fall inside silencedetect silences (-35dB, d=0.12s).
// e.g. "Nobody" startMs 3566, silence 3496-4041 => speech starts ~475 ms after the caption fires.
function snapWordStarts(words: WordTiming[], silences: Array<[number, number]>): WordTiming[] {
  // for each word whose startMs lies inside a silence [a,b]: startMs = min(b, endMs - 60); keep monotonic; endMs unchanged
}
```
Then validate: monotonic and non-overlapping, `words.length === scriptTokens.length` exactly, last end <= probed duration + 250 (existing `validateTimings`), no inter-word gap > 1.5 s inside a sentence, first word start <= 100 ms (SCRIPT-03 hook at frame 0), and after snapping <= 5% of word midpoints inside silence. Run `silencedetect` on the TTS mp3 (`noise=-35dB:d=0.12`, parse `silence_start/silence_end` from stderr). Apply to edge-tts output too (cheap, harmless). Whisper stays out of the pipeline. The ROADMAP/REQUIREMENTS wording ("Whisper-validated") should be amended like AUDIO-03 was (Open Question 2).

### Pattern 8: Citation verification (Crossref primary)
```ts
// GET https://api.crossref.org/works/{encodeURIComponent(doi)}  (optional &mailto= via CROSSREF_MAILTO)
const norm = (t: string) => t.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9 ]/g, "").trim();
// title = [title[0], subtitle[0]].join(" "); ok if ratio(norm(crossref), norm(source.title)) >= 0.85
// year: issued.date-parts[0][0] within +-1 of source.year
// retraction: any updated-by[].type in {retraction, withdrawal, expression_of_concern} => REJECT; {correction} => warn
```
Live test 2026-12-02: all 118 unique backlog DOIs resolved, title ratio >= 0.85 and year equal for all; one DOI (`10.1371/journal.pone.0127779`) carries two `correction` notices (warn, not reject). Traps from the paper-lookup skill and testing: HTTP 200 does not mean the title matches; Crossref titles may contain JATS tags and split `subtitle`; non-Crossref DOIs (DataCite: OSF/Zenodo/arXiv) 404 on Crossref; 429 is a throttle, not "not found" (honour `Retry-After`); Semantic Scholar without a key frequently 429s, so it is a fallback only; OpenAlex single-DOI lookups are free but abstracts arrive as `abstract_inverted_index` (reconstruct). [VERIFIED: live Crossref + .claude/skills/paper-lookup refs]

### Pattern 9: Similarity gate
Normalize narration (lowercase, strip punctuation), build word 3-gram sets, compute Jaccard against each of the last 30 script texts. Add a **template-skeleton check**: the first 3 words of every sentence form an opener set; reject if opener-set overlap >= 0.4 with any recent script, or if the hook's first 5 words equal a recent hook. Baseline measured: two unrelated fixture scripts have trigram Jaccard 0.006, bigram 0.015, 4-gram 0. **Starting thresholds: trigram Jaccard >= 0.12, opener overlap >= 0.4** [ASSUMED]; calibrate on the first ~10 generated scripts and keep thresholds in one constants file with unit tests using synthetic near-duplicates and template clones. Also reject if the generated text shares a long (>= 8 word) verbatim run with any history script.

### Pattern 10: QA gate (thresholds in one file; all run on the final MP4 + props)
| # | Check | Method | Fail if |
|---|-------|--------|---------|
| 1 | Container | ffprobe stream | not 1080x1920, h264, yuv420p, 30 fps |
| 2 | Duration | ffprobe format | outside [30, 60] s, or differs from mix duration by > 1.0 s (warn band 40-52 s) |
| 3 | Audio present | ffprobe + `volumedetect` + `silencedetect` | no aac stream, mean_volume < -45 dB, or dead air > 2.5 s |
| 4 | Loudness | `ebur128=peak=true` on the MP4 audio | I outside [-15,-13] LUFS or TP > -1.0 dBTP |
| 5 | Caption count/sync | props | pages = 0, token count != script word count, page with 0 or > 3 tokens, last caption end > video duration |
| 6 | Caption overflow | `measureText` in Chrome (see below) | measured width > `CAPTION_BOX.maxWidth` or block outside `SAFE_ZONE`/caption band |
| 7 | Contrast | token math + frame sampling | token contrast(text, captionScrim) < 4.5 or contrast(dim, scrim) < 3.0 for any palette; or sampled frame (every 2 s, upper-third crop median luminance) gives contrast < 3.0 in > 5% of samples |
| 8 | Frame 0 / hook | frame extract | frame 0 near-black/blank (low stddev) or first word start > 100 ms |
| 9 | Run integrity | run.json | voice not recorded; fallback not logged |

Overflow: `measureText` throws in Node. Measure inside the browser: run it in `calculateMetadata` of the `Short` composition (executed in Chrome by `selectComposition`, which returns resolved `composition.props`), after `loadFont().waitUntilDone()`, store `captionMeasure` in the returned props, and let Node read it. **Not yet spiked; do this in Wave 0.** Fallback: keep the existing `fitFontSize` heuristic but with a 12% safety margin and a QA check on the longest token. Negative tests (success criterion 5): build broken videos fast with ffmpeg lavfi (`-t 10` wrong duration, `-an` no audio, `volume=0.05`/`volume=3` loudness) and inject overflow/contrast via props to the pure check functions; no Remotion render needed. CI has no ffmpeg in `ci.yml`; add an apt step or `describe.skipIf(!hasFfmpeg)`.

### Pattern 11: Topic, state, dry-run command
- `data/topics.json`: backlog fields + `conceptKey` (kebab, assigned at seed), `status: queued|used|rejected`, `rejectReason`, `order` (Top-10 first). Seed from the approved draft (**the file holds 81 topics, CONTEXT says 78; the 3 additions came in commit 01bd1a3, see Open Questions**). Validate with zod at load; unit test asserts unique slugs/conceptKeys, every topic has >=1 verified source, every `doi_or_url` is an https DOI, series count 8.
- Selection: first queued by `order`; after the launch ten, choose by series rotation (not same series as last 2, prefer fewest-used series, seeded tiebreak). Skip topics whose slug or conceptKey is in history, or whose concept string has token-Jaccard >= 0.6 with a used concept.
- `data/history.json` append-only records `{runId,date,slug,conceptKey,series,archetype,hookPattern,layout,palette,sceneTypes,pacing,loop,musicTrack,voice,fallback,scriptText,mode:"dry"|"published",cleared}`. Dry runs append `mode:"dry"` so the next dry run differs (success criterion 3); topic status stays `queued` unless `--consume`. Hide behind a `StateStore` interface in `packages/state` (Phase 3 repoints it to the `state` branch). `--no-state` for pure experiments.
- Command: `pnpm pipeline dry-run [--topic slug] [--date YYYY-MM-DD] [--seed s] [--reuse runId] [--no-state] [--concurrency 2]`; outputs under gitignored `out/dry-run/<runId>/` (`plan.json, script.json, factcheck.json, narration.mp3, words.json, mix.m4a, props.json, video.mp4, qa.json, metadata.json, run.json, summary.md`). Exit codes: 0 cleared, 10 fact-check exhausted/rejected, 11 similarity exhausted, 12 QA failed, 13 both voices failed. Also expose stage commands for debugging. The `dry-run` module must not import `@pe/publishers` (assert in a test). CLI dispatcher requires `^[a-z0-9-]+$` command names and a `run(args)` export (existing pattern).

### Pattern 12: Metadata (META-01, deterministic)
Title = topic title (backlog max 55 chars; assert < 100, US spelling). Description: hook sentence + one-line takeaway, `Sources:` (only verified sources actually cited by claims; `Surname et al. (Year). Title. Venue. https://doi.org/...`), `Series: <series>`, `General psychology, not medical advice.` (every video, D-14), an AI-assistance line ("Script and voice are AI-assisted.", PITFALLS Pitfall 7), then 3-5 hashtags (`#Shorts` + series tag + 1-2 concept tags). Strip `<` and `>` (YouTube rejects them) and cap at 5000 bytes [ASSUMED for the angle-bracket rule; verify in Phase 3 test upload]. Keep `containsSyntheticMedia: true` for Phase 3.

### Anti-Patterns to Avoid
- `useFrame`, clocks, or any time source in 3D code (forbidden; causes flicker).
- `@react-three/drei` `<Environment>`/loaders/`useTexture` (network fetch; non-deterministic) and any async asset.
- Rendering locally with `angle` while CI uses `swangle`.
- Concurrency 4 with swangle (slower locally: 67 s vs 46 s for 300 frames).
- LLM-facing schemas with optional/nullable/union-heavy fields or `z.record`.
- Letting the LLM invent citations: cite only the closed source list.
- Whisper, embeddings, drei, a second TTS engine (all rejected above).
- Marking a topic `used` for a failed/uncleared run.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JSON from the LLM | regex/JSON.parse repair | `messages.parse` + `zodOutputFormat` | Grammar-constrained, validated |
| Text width measurement | char-width heuristics | `@remotion/layout-utils measureText` in Chrome | Real font metrics; the existing `CHAR_W = 0.62` is a guess |
| Loudness | custom RMS math | ffmpeg `loudnorm` two-pass + `ebur128` | EBU R128 correct |
| Ducking | per-frame gain curves | `sidechaincompress` | Standard, deterministic |
| Silence/timing check | speech model | `silencedetect` | Cheap, no model |
| DOI/metadata lookup | scraping | Crossref REST (+OpenAlex/S2 fallback) | Authoritative, free |
| Retry/backoff | ad hoc loops | `p-retry` (already used) + SDK `maxRetries` | Edge cases |
| Caption paging, TTS fallback | new code | existing `captionPages`, `synthesizeWithFallback` | Built and tested |
| Rounded boxes | custom geometry | `three/addons/geometries/RoundedBoxGeometry.js` | Present in r187 |
| WCAG contrast | package | 10-line relative-luminance function | Trivial; no dependency needed |
| n-gram Jaccard, mulberry32 | package | ~30 lines each, unit-tested | Hand-rolling is fine here; no good small dep |

**Key insight:** the risky parts are *policy* (what may be claimed, what counts as different, what counts as licensed), not code. Encode them as data files with tests (`myth-denylist.json`, `licenses.json`, thresholds file), not as prompt text alone.

## Common Pitfalls

### Pitfall 1: Early captions on sentence-initial words (fal timings)
**What goes wrong:** caption highlight and scene cuts fire up to ~0.5 s before the word is audible. **Why:** fal/ElevenLabs character timings attribute the inter-sentence pause to the following word. **Avoid:** Pattern 7 snap. **Detect:** words whose start lies inside a `silencedetect` interval (14/137 on short45). [VERIFIED: fixture analysis]

### Pitfall 2: White captions fail on pastel; dim grey disappears on mid-tones
**What goes wrong:** D-04's warm pastel palette with white captions is ~1.2:1 on a light peach; the fixed `BRAND.captionDim #8C93A0` (L ~0.29) is ~1:1 on a mid-tone background. **Avoid:** each palette defines `captionScrim` (a top gradient/vignette DOM layer or darker upper-third bg) and its own `captionDim` (e.g. white at ~55% over the scrim); QA check 7 verifies on every palette. Also check the gold `#FFD23F` count-up and pills against the callout-band background per palette. [ASSUMED: numbers from WCAG luminance maths]

### Pitfall 3: swangle vs angle, and concurrency
Different pixels, different speed (see Pattern 2). Pin `gl` and concurrency in code, not CLI defaults.

### Pitfall 4: three r187 / r3f 9.8.2 warnings and removals
`PCFSoftShadowMap` was removed (r3f's `shadows` prop still triggers a console warning and falls back to PCF, which dithers); `THREE.Clock` deprecation warning is harmless. Use VSM via `onCreated`, shadow-camera frustum fitted to the set, 1024 map, one shadow-casting light. [VERIFIED: local logs]

### Pitfall 5: Structured-output limits bite late
24 optional params, 16 union params, no min/max, enum casing drift, `max_tokens` includes thinking, `stop_reason: "refusal"` returns 200 with non-conforming output. A schema with an optional `callout` per beat can hit the limits. Use sentinel values; check `stop_reason` and `parsed_output`.

### Pitfall 6: Circular fact-checking
Haiku checking Haiku shares the same myths. Mitigation is structural: closed source list, external Crossref check, source abstracts in the checker prompt, deterministic denylist, and logging every rejection (a checker that approves 100% of scripts is broken; add a seeded "bad script" regression test with a known myth that must be rejected).

### Pitfall 7: Narration text vs caption tokens
eleven-v3 reads bracketed audio tags and applies text normalization (`apply_text_normalization: auto`), so digits/symbols can tokenize differently from the script and desync captions (`restoreDisplayWords` falls back with a warning on mismatch). Lint: no `[ ] < >`, emoji, or SSML; spell out numbers in narration where practical; QA requires caption tokens == script words (fixtures currently match: 137/137, 222/222).

### Pitfall 8: Content ID on "CC0" music
CC0 does not prevent Content ID claims (an OpenGameArt thread reports one on a track). Mitigate: mix several artists, record proof, make `licenses.json` allow a `blocked:true` flag, keep music ducked and low, and check the Studio Checks tab for the first videos in Phase 3. [CITED: opengameart.org comments via search; MEDIUM]

### Pitfall 9: Idempotence vs LLM nondeterminism
Reruns call the LLM again and produce a different script. Cache stage outputs per runId and add `--reuse`.

### Pitfall 10: Local env
Default Node is 18: use `source ~/.nvm/nvm.sh && nvm use 22 >/dev/null` before pnpm/node; git must be `/usr/bin/git`. `ANTHROPIC_API_KEY` and `FAL_KEY` are unset in this shell; live runs need them (tests mock all network).

## Code Examples

### Crossref verify (shape)
```ts
export async function verifyDoi(doi: string, src: SourceRecord, f = fetch): Promise<VerifyResult> {
  const r = await pRetry(() => f(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { headers: { "User-Agent": "the-why-of-habits/1.0" } }), { retries: 2 });
  if (r.status === 404) return { ok: false, reason: "not_in_crossref" };      // may be DataCite: try S2 DOI lookup
  if (r.status === 429) throw new Error("throttled");                          // retry/backoff, never "unverified"
  const m = (await r.json()).message;
  /* title ratio >= 0.85, year +-1, updated-by retraction => reject, correction => warn */
}
```

### Hedging lint (D-12/FACT-04)
```ts
const BANNED = /\b(science (has )?prove[sd]?|scientists (have )?proved?|it'?s proven|studies prove|always|never fails)\b/i;
const NEEDS_HEDGE = new Set(["mixed", "single", "speculative"]);
// claim.label in NEEDS_HEDGE => its beat must contain a hedge ("one study", "researchers suggest", "may", "psychologists think", "one idea");
// "research shows" / "studies show" only when label === "robust".
```

### Seeded RNG (pure, core)
```ts
export const hashSeed = (s: string): number => { let h = 1779033703 ^ s.length; for (const c of s) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; };
export const mulberry32 = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `output_format` + beta header | `output_config.format` (+ `output_config.effort`) | 2026 | no beta header; `zodOutputFormat` with `messages.parse` |
| Extended thinking budgets | Adaptive thinking + effort | Haiku 5.5 | thinking counts toward `max_tokens` |
| `PCFSoftShadowMap` | `VSMShadowMap` / `PCFShadowMap` | three r18x | soft clay shadows via VSM |
| Remotion `useVideoTexture` | `@remotion/media` | 4.0.x | not needed (no video textures) |

**Deprecated/outdated:** Haiku 4.5 / Claude 3 IDs; `slopcheck install`; Kokoro (D-06); `^` ranges on @remotion/*.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | swangle works on the GitHub ubuntu-24.04 runner and a 45 s 3D cut renders in ~6-12 min, 75 s worst case ~9-19 min at conc 2 (local M-series: 300 trivial frames = 46 s at conc 2) | Pattern 2, D-05 | D-05 fails; need leaner scenes, shorter cut, or concurrency tuning. Wave 0 workflow spike required |
| A2 | `selectComposition`'s `calculateMetadata` can run `measureText` after font load and return results via `composition.props` | Pattern 10 | Fall back to heuristic with margin |
| A3 | Similarity thresholds (trigram 0.12, opener 0.4, 8-word verbatim) | Pattern 9 | Too many rejections or too little protection; calibrate on real scripts |
| A4 | Rewrite cap = 3 attempts; variation windows (N=6, hook 3, palette 2, music 8); loop ~30% | Patterns 4, 5 | Tuning only |
| A5 | Haiku cost ~$0.01-0.05/day typical, <$0.15 worst case (Haiku 5.5 listed "from $0.10/$0.50 per MTok") | Summary | Budget still tiny even at 10x |
| A6 | YouTube rejects `<` `>` in title/description; 5000-byte description limit | Pattern 12 | Upload error in Phase 3; verify in test upload |
| A7 | 5 archetypes, 6 hooks, 12 scene types, 4 layouts as listed are acceptable creative scope | Pattern 5 | Owner may want to reshape at the visual sign-off |
| A8 | HoliznaCC0 / omfgdude / josepharaoh99 / gm3 cc0-beats can yield ~15 usable lo-fi CC0 tracks (FMA album page verified CC0 1.0; OGA pages returned 403 to my fetch, license text from search snippets only) | Music | Fewer usable tracks or attribution-required items; owner approval step needed |
| A9 | QA tolerances (loudness +-1 LU, TP -1.0, duration 30-60, silence 2.5 s, mean_volume -45 dB) | Pattern 10 | Tuning only |
| A10 | Contrast figures (white on light peach ~1.2:1) from WCAG maths, not measured on a rendered palette | Pitfall 2 | Palette design adjusts |

## Open Questions (RESOLVED)

1. **Owner inputs needed:** `ANTHROPIC_API_KEY` (local `.env` + GitHub Secret) and `FAL_KEY` for the live dry run; optional `CROSSREF_MAILTO`. Tests mock all network. Plan a human-action checkpoint.
   RESOLVED: R-7. The owner adds the key with the clipboard -> local file -> `gh secret set` method in a human-action checkpoint (plan 02-14, end of Wave 3) before the first live call. All tests mock network.
2. **Reword AUDIO-02 and ROADMAP criterion 4** ("Whisper-validated") to "acoustically validated (silence-snap + sanity checks)" as was done for AUDIO-03. Recommended; needs owner OK.
   RESOLVED: R-2. No Whisper; silencedetect snap + sanity validator. AUDIO-02, AUDIO-03 and ROADMAP criterion 4 are reworded in plan 02-03.
3. **Checker model:** Haiku 5.5 (FACT-01 wording, cheapest) vs Sonnet 5.5 (~$0.03/day, more independent). Recommend Haiku default plus `FACTCHECK_MODEL` env override; owner decides.
   RESOLVED: R-1. Writer = claude-haiku-5-5; adversarial checker = claude-sonnet-5-5 (~$0.03/day). Both are config constants (plan 02-05); FACT-01 is reworded in plan 02-12.
4. **Backlog count:** CONTEXT says 78 approved; the file has 81 (commit 01bd1a3 added 3 KD-Mind outlier topics and strengthened the chair topic after approval). Confirm the 3 additions before seeding.
   RESOLVED: R-5. The owner approved all 81 topics (the 3 additions were made at the owner request). The 81-topic JSON is seeded with the Top 10 first (plan 02-02).
5. **Dry-run history semantics:** recommended `mode:"dry"` entries count for variation/similarity but not topic consumption (`--consume` to burn). Confirm.
   RESOLVED: R-4. Dry runs read history but write no state by default. `--record` persists history and topic status (Phase 3 uses it); `--state-dir` lets demos record into a temp copy (plan 02-06).
6. **Music curation:** the pack is a one-time human-assisted task (OpenGameArt blocks automated fetch with 403). Owner approves the final ~15 list, like the backlog. Accept residual Content ID risk (Pitfall 8)? Optional supplement: our own synthesized beds (zero third-party risk).
   RESOLVED: R-6. Human-assisted curation checkpoint (plan 02-08); a deterministic generated bed is used until the pack lands (plan 02-03); Content ID residual risk is documented and tracked.
7. **Visual fidelity vs render cost** can only be judged on real sets; per `human_verify_mode: end-of-phase`, plan an owner visual review of 3-4 dry-run cuts.
   RESOLVED: end-of-phase owner review pack of 3 live cuts plus 12-set stills (plan 02-13); the runner gate before building all sets is R-3 (plan 02-07).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node 22 (nvm) | everything | yes (default 18, use nvm 22) | 22.x | none needed |
| pnpm | install | yes | 12.25.1 | -- |
| ffmpeg / ffprobe | mix, QA, snap | yes (`sidechaincompress`, `loudnorm`, `ebur128`, `silencedetect` present) | 8.1 local; apt ~6.1 on CI | -- |
| Chrome Headless Shell | render | yes (downloaded by Remotion) | per Remotion 4.0.548 | -- |
| Python 3 + edge-tts | Ryan fallback | python 3.14.6 + `.venv` present | edge-tts per requirements.txt | -- |
| `ANTHROPIC_API_KEY` | script/checker | NO (unset) | -- | none; owner must provide (fail closed) |
| `FAL_KEY` | Brian TTS | NO (unset) | -- | edge Ryan (D-06) |
| Crossref/OpenAlex/S2 network | FACT-03 | reachable (tested) | -- | citation-cache |
| GitHub Actions ubuntu-24.04 + software GL | D-05 benchmark | not yet verified for WebGL | 4 vCPU/16 GB observed in Phase 1 | tune scenes |

**Missing with no fallback:** `ANTHROPIC_API_KEY` (live run). **With fallback:** `FAL_KEY`.

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (no user auth; API keys only) | -- |
| V3 Session | no | -- |
| V4 Access Control | minimal | GitHub Secrets scoping; `ANTHROPIC_API_KEY` only to the job that needs it |
| V5 Input Validation | yes | zod for LLM output, topics, history, licenses, props; slug `^[a-z0-9-]+$`; path joins under `out/`; spawn with arg arrays (no shell) |
| V6 Cryptography | no hand-rolled crypto | sha256 (node:crypto, Node-side only) for music manifest |
| V10/V14 Config & supply chain | yes | exact pins, pin gate, `scripts/secret-scan.sh` in CI, no postinstall packages |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Prompt injection via Crossref/OpenAlex text or topic data | Tampering | delimited untrusted blocks; schema-constrained output; deterministic gates override LLM |
| Secret leakage (API key in logs/errors) | Info disclosure | never log keys; reuse the `replaceAll(key, "***")` pattern from `fallback.ts`; `.env` is gitignored |
| Fabricated/ retracted citation published | Integrity | Crossref check + retraction reject + closed source list |
| Path traversal via topic slug/run id | Tampering | validate slug and runId charset; resolve and assert prefix |
| Malicious/changed music file | Tampering | sha256 in `licenses.json`, CI test |
| Unlicensed asset | Legal | manifest test enforces `license === "CC0-1.0"` + proof |
| Runaway LLM spend | DoS | attempt cap, `max_tokens`, SDK timeout, no retries beyond cap |

## Sources

### Primary (HIGH)
- npm registry queries 2026-12-02 (versions, peers, postinstall, publish dates, weekly downloads)
- https://platform.claude.com/docs/en/models/overview (Haiku 5.5 ID/price/effort/retirement)
- https://platform.claude.com/docs/en/build-with-claude/structured-outputs (zodOutputFormat, limits, stop reasons)
- https://platform.claude.com/docs/en/build-with-claude/effort (`output_config.effort`, Haiku 5.5 guidance)
- https://www.remotion.dev/docs/three and /docs/gl-options and /docs/layout-utils/measure-text
- Remotion plugin 4.0.548 rules: `~/.claude/plugins/cache/remotion/remotion/4.0.548/skills/remotion-markup/{3d,audio,measuring-text}.md`
- `.claude/skills/paper-lookup` (crossref/openalex/semantic-scholar references)
- Local experiments (scratchpad `spike/`): 3D clay render at swangle/angle, framemd5 determinism, VSM vs PCF stills, loudnorm/sidechain run, silencedetect vs fixture words, 118-DOI Crossref sweep

### Secondary (MEDIUM)
- https://freemusicarchive.org/music/holiznacc0/winter-lofi (CC0 1.0 stated on page)
- OpenGameArt Holizna collections / omfgdude tracks / gm3 cc0-beats (web search snippets; pages 403 to fetch)

### Tertiary (LOW)
- Content ID claim report on an OpenGameArt thread (single anecdote)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, versions and peers verified, render tested locally.
- Architecture: MEDIUM-HIGH, patterns tested in pieces; runner WebGL perf and `calculateMetadata` measuring untested (A1, A2).
- Pitfalls: HIGH for the ones measured (timing early-start, swangle/angle, three r187, structured output limits); MEDIUM for Content ID and contrast numbers.
- Thresholds (similarity, QA, variation windows): LOW-MEDIUM by design; calibrate.

**Research date:** 2026-12-02
**Valid until:** ~2026-12-30 for pins/APIs (Remotion, three, Anthropic SDK move fast); re-check `@remotion/*` and SDK versions before the first install.

## Suggested Wave 0 / decomposition hints for the planner
- **Wave 0 spikes (cheap, de-risk first):** (a) CI workflow dispatch rendering a 3D smoke scene at 45 s/75 s, conc 2 vs 4, `swangle`, with determinism check (A1/D-05); (b) `calculateMetadata` + `measureText` caption measurement (A2); (c) Crossref client against the seeded backlog (already passes 118/118).
- **Plans:** backlog+state+selection (TOPIC) -> content engine (SCRIPT/FACT) -> variation+similarity (VAR) -> audio (AUDIO-02/04, mix, loudness; music curation checkpoint) -> 3D kit (two plans: infra + 4 sets, then remaining 8) -> QA gate (RENDER-04) -> metadata + dry-run orchestration + D-05 re-benchmark (META-01, OPS-08).
- Back-compat: existing fixtures (`fixtures/short45|short75|smoke`) must still parse; add the new script fields with defaults and keep `IconScene` as the code fallback (D-01).

## Project Constraints (from CLAUDE.md)
- Exact pins on all `@remotion/*` (no `^`); add `@remotion/three` and `@remotion/layout-utils` to overrides and the pin check.
- Determinism: no unseeded randomness in render path; `--concurrency 2` pinned; output identical at equal concurrency.
- Secrets only in GitHub Secrets (`FAL_KEY`, `YT_*`; Phase 2 adds `ANTHROPIC_API_KEY`); tests mock all network.
- Budget near zero: Haiku only (pennies/day), free TTS/CI; Actions free on public repo.
- Model `claude-haiku-5-5` pinned; do not use Haiku 4.5/Claude 3 IDs.
- English only, US spelling (D-16); YouTube Shorts only; no Instagram/TikTok work.
- GSD workflow: changes go through GSD commands; tests written before code (vitest).
- Local: Node via nvm 22; `/usr/bin/git`.
