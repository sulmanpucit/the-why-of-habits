---
phase: quick-261202-lxl
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - packages/core/src/schemas.ts
  - packages/core/test/schemas.test.ts
  - packages/audio/src/types.ts
  - packages/audio/src/timing.ts
  - packages/audio/src/falElevenLabs.ts
  - packages/audio/src/fallback.ts
  - packages/audio/src/index.ts
  - packages/audio/test/timing.test.ts
  - packages/audio/test/provider.test.ts
  - packages/audio/test/fal.test.ts
  - packages/audio/test/fixtures/fal-timestamps.json
  - apps/pipeline/src/commands/tts.ts
  - .github/workflows/render-bench.yml
  - .github/workflows/ci.yml
  - fixtures/short45/narration.mp3
  - fixtures/short45/words.json
  - fixtures/short75/narration.mp3
  - fixtures/short75/words.json
  - docs/BRAND.md
  - .planning/phases/01-*/01-CONTEXT.md
  - CLAUDE.md
  - .planning/PROJECT.md
  - .planning/STATE.md
autonomous: true
requirements: [QUICK-261202-lxl]
user_setup: []

must_haves:
  truths:
    - "`pnpm run pipeline tts` with FAL_KEY set produces narration.mp3 + words.json voiced by ElevenLabs Brian (fal-ai/elevenlabs/tts/eleven-v3) and logs provider=elevenlabs-fal"
    - "With FAL_KEY unset, or fal failing after p-retry retries, the same command falls back to edge-tts en-GB-RyanNeural +12% and logs provider=edge plus the fallback reason"
    - "words.json records which provider/voice/model was used (and fallbackFrom/fallbackReason when the fallback fired)"
    - "Existing script.json fixtures (which only have voice/rate) still parse; Script gains a tts block with ElevenLabs defaults"
    - "Unit tests never call fal.ai (fetch is mocked); `pnpm -r test` and `pnpm run smoke` pass"
    - "FAL_KEY is never logged, printed, or committed; it exists as a GitHub repo secret and is wired only into the TTS step"
  artifacts:
    - path: "packages/audio/src/falElevenLabs.ts"
      provides: "FalElevenLabsProvider implementing TtsProvider"
      contains: "fal.run/fal-ai/elevenlabs/tts/eleven-v3"
    - path: "packages/audio/src/fallback.ts"
      provides: "synthesizeWithFallback (primary fal -> edge fallback)"
      exports: ["synthesizeWithFallback"]
    - path: "packages/audio/src/timing.ts"
      provides: "falCharsToTimings character->word alignment"
      exports: ["falCharsToTimings", "edgeWordsToTimings", "validateTimings"]
    - path: "packages/audio/test/fixtures/fal-timestamps.json"
      provides: "Trimmed real fal timestamp response slice"
    - path: "packages/core/src/schemas.ts"
      provides: "TtsConfigSchema + Script.tts with defaults; WordsFileSchema optional model/fallback fields"
      contains: "elevenlabs-fal"
  key_links:
    - from: "apps/pipeline/src/commands/tts.ts"
      to: "synthesizeWithFallback"
      via: "import from @pe/audio"
      pattern: "synthesizeWithFallback"
    - from: "packages/audio/src/falElevenLabs.ts"
      to: "process.env.FAL_KEY"
      via: "Authorization: Key header"
      pattern: "Authorization"
    - from: ".github/workflows/render-bench.yml"
      to: "secrets.FAL_KEY"
      via: "step env"
      pattern: "secrets.FAL_KEY"
---

<objective>
Make ElevenLabs (voice "Brian", model `fal-ai/elevenlabs/tts/eleven-v3`, via fal.ai) the PRIMARY TTS provider behind the existing TtsProvider/getTtsProvider swap point in packages/audio, with automatic fallback to edge-tts `en-GB-RyanNeural` at `+12%` when FAL_KEY is missing or the fal call fails after retries. Record the provider used in words.json and the CLI log. Regenerate fixture audio with the new voice, wire the secret into CI, and update docs/decision records.

Purpose: Owner decision 2026-12-02 (listened to samples, picked Brian-eleven-v3). Supersedes D-04 voice choice; keeps D-06/D-07 swap-point design (edge stays as resilient free fallback).
Output: New fal provider + fallback orchestrator + tests, schema extension, regenerated short45/short75 narration, workflow wiring, updated docs.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/STATE.md
@packages/audio/src/types.ts
@packages/audio/src/timing.ts
@packages/audio/src/edgeTts.ts
@packages/audio/src/index.ts
@packages/audio/test/provider.test.ts
@packages/audio/test/timing.test.ts
@packages/core/src/schemas.ts
@packages/core/test/schemas.test.ts
@apps/pipeline/src/commands/tts.ts
@.github/workflows/render-bench.yml
@.github/workflows/ci.yml
@out/voice-samples/elevenlabs/Brian-eleven-v3.timestamps.json

## Environment quirks (verbatim from orchestrator, MUST follow)

- Node default 18 — prefix every node/pnpm command with `source ~/.nvm/nvm.sh && nvm use 22 >/dev/null &&`
- Shell guard blocks plain `git add/commit/status` → use `/usr/bin/git` and `commit -F <msgfile>` (scratchpad /private/tmp/claude-501/-Applications-MAMP-htdocs-psychology-explained/0e83aa07-74f3-4ff5-866b-067fc458ed5e/scratchpad)
- Run CLI as `pnpm run pipeline <cmd>`
- No new deps unless essential (use global fetch; p-retry already installed)
- Commit messages end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
- Push to origin main at the end.
- FAL_KEY: only from process.env. Owner's local key at ~/.config/why-of-habits/fal_key. For local runs only: `export FAL_KEY="$(cat ~/.config/why-of-habits/fal_key)"` inside the same command — NEVER echo/print/log it, never write it to any repo file.

## fal API (verified by owner)

POST https://fal.run/fal-ai/elevenlabs/tts/eleven-v3, header `Authorization: Key $FAL_KEY`, `Content-Type: application/json`, body
{text, voice:"Brian", stability (0-1, default 0.5), timestamps:true, apply_text_normalization:"auto"}.
Response: {audio:{url}, timestamps:[{characters:[...], character_start_times_seconds:[...], character_end_times_seconds:[...]}, ...]} — an ARRAY of character-level chunks (the sample file shows chunk boundaries can fall mid-word and chunks can start with a space). v3 has NO speed parameter.

## Existing contracts

- WordTiming = {text, startMs, endMs} (packages/audio/src/types.ts). Remotion Caption mapping ({text with leading space, startMs, endMs, timestampMs, confidence:null}) happens downstream in packages/core from words.json — the new provider must emit the SAME words.json shape as edge: {provider, voice, rate, words:[WordTiming]} plus optional new fields.
- validateTimings(words, audioDurationMs) must pass for fal output.
- packages/core captionPages restores punctuation/casing from script tokens when words line up 1:1; fal words carry punctuation already (e.g. "chair?") — verify captions still render correctly in smoke.
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Schema tts block + fal character->word timing (TDD)</name>
  <files>packages/core/src/schemas.ts, packages/core/test/schemas.test.ts, packages/audio/src/timing.ts, packages/audio/src/types.ts, packages/audio/test/timing.test.ts, packages/audio/test/fixtures/fal-timestamps.json</files>
  <behavior>
    - ScriptSchema.parse(existing fixture without `tts`) yields tts = {provider:"elevenlabs-fal", voice:"Brian", model:"fal-ai/elevenlabs/tts/eleven-v3", stability:0.5}; voice still "en-GB-RyanNeural", rate still "+12%" (edge fallback settings, unchanged)
    - ScriptSchema accepts tts.provider "edge"; rejects tts.provider "nope" and stability 1.5
    - WordsFileSchema accepts the old words.json shape and also optional model, fallbackFrom, fallbackReason strings
    - falCharsToTimings on a single chunk "Why do" returns [{text:"Why",startMs:0,endMs:160},{text:"do",startMs:213,endMs:320}] (start = first char start*1000, end = last char end*1000, Math.round to integer ms)
    - falCharsToTimings concatenates chunks: a word split across two chunks becomes ONE word; leading/trailing/multiple whitespace (space, newline) produces no empty words
    - falCharsToTimings on the trimmed real fixture produces monotonic words that pass validateTimings(words, lastEndMs)
    - falCharsToTimings throws if a chunk's characters/start/end arrays differ in length
  </behavior>
  <action>
    Schema (packages/core/src/schemas.ts): add exported TtsConfigSchema = z.object({provider: z.enum(["elevenlabs-fal","edge"]).default("elevenlabs-fal"), voice: z.string().default("Brian"), model: z.string().default("fal-ai/elevenlabs/tts/eleven-v3"), stability: z.number().min(0).max(1).default(0.5)}). Add `tts: TtsConfigSchema.prefault({})` to ScriptSchema (zod is 4.6.7: plain `.default({})` would NOT apply inner defaults — use `.prefault({})`; if prefault is unavailable, use `.default({provider:"elevenlabs-fal", voice:"Brian", model:"fal-ai/elevenlabs/tts/eleven-v3", stability:0.5})`). Keep top-level `voice`/`rate` exactly as-is, and add a doc comment that they are the edge-tts fallback settings. Add `.optional()` string fields model, fallbackFrom, fallbackReason to WordsFileSchema. Export type TtsConfig. Do NOT edit fixture script.json files (defaults cover them). Update schemas.test.ts with the behavior cases above.

    Timing (packages/audio/src/timing.ts): add exported interface FalTimestampChunk {characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[]} and function falCharsToTimings(chunks: FalTimestampChunk[]): WordTiming[]. Flatten all chunks into one char stream (validate equal array lengths per chunk, throw otherwise), then walk: whitespace (/\s/) closes the current word; non-whitespace appends to it, recording start of first char and end of last char. Convert seconds to ms with Math.round(sec*1000). Keep edgeWordsToTimings/validateTimings unchanged.

    Types (packages/audio/src/types.ts): extend TtsResult with optional model?: string, fallbackFrom?: string, fallbackReason?: string. Extend the synthesize input type to a named exported interface TtsInput {text; voice; rate; outDir; model?: string; stability?: number} and use it in TtsProvider (edge ignores model/stability).

    Fixture: create packages/audio/test/fixtures/fal-timestamps.json by copying the first 3-4 chunks of out/voice-samples/elevenlabs/Brian-eleven-v3.timestamps.json (use a small node/jq one-liner, keep it under ~4 KB). Make sure at least one word spans a chunk boundary in the slice (the sample's first chunk ends at "some" followed by a chunk starting with " people" — if no word spans a boundary in the slice, add a separate small hand-written split-word case in the test instead). Tests must not read from out/.

    Write tests first (RED), then implement (GREEN).
  </action>
  <verify>
    <automated>cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && pnpm vitest run packages/core/test/schemas.test.ts packages/audio/test/timing.test.ts</automated>
  </verify>
  <done>Schema and timing tests pass; existing fixtures still parse; falCharsToTimings handles multi-chunk, split words and whitespace runs.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: FalElevenLabsProvider + edge fallback orchestrator + CLI wiring (fetch mocked in tests)</name>
  <files>packages/audio/src/falElevenLabs.ts, packages/audio/src/fallback.ts, packages/audio/src/index.ts, packages/audio/test/fal.test.ts, packages/audio/test/provider.test.ts, apps/pipeline/src/commands/tts.ts</files>
  <behavior>
    - getTtsProvider("elevenlabs-fal").name === "elevenlabs-fal"; getTtsProvider("edge").name === "edge"; unknown name throws /Unknown TTS provider/
    - FalElevenLabsProvider with injected fake fetch: POSTs to https://fal.run/fal-ai/elevenlabs/tts/eleven-v3 with header Authorization "Key test-key" and JSON body {text, voice:"Brian", stability:0.5, timestamps:true, apply_text_normalization:"auto"}; then GETs audio.url; writes narration.mp3 and words.json {provider:"elevenlabs-fal", voice:"Brian", rate:"n/a", model, words} (probe injected/mocked so no real ffprobe dependency on an empty mp3)
    - Non-2xx fal response throws an Error whose message includes status and a truncated body but NEVER the key (assert message does not contain "test-key")
    - synthesizeWithFallback with no FAL_KEY: does not call fetch, uses edge provider (injected fake), result.provider "edge", fallbackFrom "elevenlabs-fal", fallbackReason matches /FAL_KEY/
    - synthesizeWithFallback when fal provider throws: falls back to edge, fallbackReason carries the error message
    - synthesizeWithFallback with tts.provider "edge" or env TTS_PROVIDER=edge: goes straight to edge, no fallbackFrom
    - Fallback result's words.json is rewritten to include fallbackFrom/fallbackReason
  </behavior>
  <action>
    packages/audio/src/falElevenLabs.ts: class FalElevenLabsProvider implements TtsProvider, name = "elevenlabs-fal". Constructor options {apiKey?: string (default process.env.FAL_KEY), fetchImpl?: typeof fetch (default globalThis.fetch), probe?: (file)=>Promise<number> (default probeDurationMs), retries?: number (default 2)}. synthesize(input: TtsInput): throw immediately if no apiKey ("FAL_KEY not set"). Inside pRetry (retries from options; use a short minTimeout like 500ms, and in tests pass retries:0 or a tiny minTimeout): POST JSON per the API contract (model id from input.model ?? "fal-ai/elevenlabs/tts/eleven-v3" → URL `https://fal.run/${model}`; voice from input.voice; stability input.stability ?? 0.5). On !res.ok throw Error(`fal ${status}: ${body.slice(0,300)}`) — never interpolate the key or headers. Parse json, require audio.url and a non-empty timestamps array. Download audio.url with fetchImpl, write bytes (Buffer.from(await r.arrayBuffer())) to outDir/narration.mp3. words = falCharsToTimings(timestamps); audioDurationMs = await probe(audioPath); validateTimings(words, audioDurationMs). Write words.json {provider, voice, rate:"n/a", model, words} (v3 has no speed param, hence rate "n/a"). Return TtsResult with model. Use no new dependencies.

    packages/audio/src/fallback.ts: export async function synthesizeWithFallback(opts: {text: string; outDir: string; tts: {provider: "elevenlabs-fal"|"edge"; voice: string; model: string; stability: number}; edge: {voice: string; rate: string}; env?: NodeJS.ProcessEnv; providers?: {fal?: TtsProvider; edge?: TtsProvider}; log?: (msg: string)=>void}): Promise<TtsResult>. Logic: forced edge if opts.tts.provider === "edge" or env.TTS_PROVIDER === "edge" → edge.synthesize({text, voice: edge.voice, rate: edge.rate, outDir}). Otherwise if !env.FAL_KEY → reason "FAL_KEY not set"; else try fal provider (default new FalElevenLabsProvider({apiKey: env.FAL_KEY})), on error reason = err.message. On fallback: log `tts: elevenlabs-fal unavailable (${reason}); falling back to edge ${voice} ${rate}` (console.warn by default), run edge, then re-read words.json, add fallbackFrom:"elevenlabs-fal" and fallbackReason, write it back, and return result with those fields. Ensure reason strings cannot contain the key (they come from our own error messages).

    packages/audio/src/index.ts: register "elevenlabs-fal" → new FalElevenLabsProvider() in the registry; export FalElevenLabsProvider and synthesizeWithFallback. Change getTtsProvider default to `process.env.TTS_PROVIDER ?? "elevenlabs-fal"` and keep the "D-07 swap point" comment. Update provider.test.ts: default now "elevenlabs-fal" (with TTS_PROVIDER unset), edge still selectable by name, FalElevenLabsProvider satisfies TtsProvider.

    apps/pipeline/src/commands/tts.ts: replace getTtsProvider().synthesize(...) with synthesizeWithFallback({text, outDir, tts: script.tts, edge: {voice: script.voice, rate: script.rate}}). Log line becomes `tts: provider=${res.provider} voice=${res.voice} rate=${res.rate}${res.model ? ` model=${res.model}` : ""}${res.fallbackFrom ? ` fallbackFrom=${res.fallbackFrom}` : ""} words=... duration=...`. Never log env.

    packages/audio/test/fal.test.ts: implement all behavior cases with vi.fn fake fetch returning Response objects (new Response(JSON.stringify(...)) for the POST, new Response(new Uint8Array([1,2,3])) for audio), fixture timestamps from test/fixtures/fal-timestamps.json, temp outDir via fs.mkdtemp(os.tmpdir()), injected probe returning a duration ≥ last word endMs. Fake edge provider writes its own words.json in outDir. Also add a guard test: vi.stubGlobal("fetch", ...throwing fn) in fallback tests to prove the no-key path never touches the network.
  </action>
  <verify>
    <automated>cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && pnpm vitest run packages/audio packages/core</automated>
  </verify>
  <done>All audio tests pass with mocked fetch; CLI uses synthesizeWithFallback; typecheck clean; no test touches fal.run.</done>
</task>

<task type="auto">
  <name>Task 3: Secret + workflows, regenerate fixtures with Brian, docs/decision records, commit + push</name>
  <files>.github/workflows/render-bench.yml, .github/workflows/ci.yml, fixtures/short45/narration.mp3, fixtures/short45/words.json, fixtures/short75/narration.mp3, fixtures/short75/words.json, docs/BRAND.md, .planning/phases/01-*/01-CONTEXT.md, CLAUDE.md, .planning/PROJECT.md, .planning/STATE.md</files>
  <action>
    1. Secret: `gh secret set FAL_KEY --repo sulmanpucit/the-why-of-habits < ~/.config/why-of-habits/fal_key` (stdin redirect, never echo). Confirm with `gh secret list --repo sulmanpucit/the-why-of-habits | grep FAL_KEY` (shows name only).

    2. Workflows: render-bench.yml tts-smoke job — keep the existing edge-tts reliability loop but pin it with step env `TTS_PROVIDER: edge` (it measures edge, which is now the fallback). Add a following step "fal tts (primary)" with `continue-on-error: true` and env `FAL_KEY: ${{ secrets.FAL_KEY }}` that runs `pnpm run pipeline tts --script fixtures/smoke/script.json --out-dir out/smoke-fal` and greps the log for `provider=elevenlabs-fal`. Expose FAL_KEY only in that step's env (not job/workflow level). ci.yml: leave unchanged and do NOT add FAL_KEY — CI only runs unit tests, which mock fetch and never call fal (it is listed in files_modified only because it was reviewed).

    3. Regenerate fixtures (local, with key): run for short45:
    `cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && export FAL_KEY="$(cat ~/.config/why-of-habits/fal_key)" && pnpm run -s pipeline tts --script fixtures/short45/script.json --out-dir fixtures/short45`
    Expect log `provider=elevenlabs-fal voice=Brian ... duration≈49.9s`. If it logs provider=edge, STOP and investigate (do not commit edge audio as the new fixture). fixtures/smoke has only script.json (no audio) — do not add audio there. Then generate short75 into a scratch dir first (`--out-dir <scratchpad>/short75`); if duration ≤ ~85s, copy narration.mp3 + words.json into fixtures/short75 and record the duration; otherwise leave short75 on edge audio and record why. Then run `pnpm -r test` (or `pnpm vitest run` if -r has no per-package scripts) and `pnpm run smoke`; both must pass. Extract one still (`pnpm run stills` if it works on short45) and eyeball that captions show punctuation correctly.

    4. Docs/records (dated 2026-12-02):
    - docs/BRAND.md "Voice and rate" section: primary voice ElevenLabs "Brian", model eleven-v3 via fal.ai (`fal-ai/elevenlabs/tts/eleven-v3`, stability 0.5, no speed param); edge-tts en-GB-RyanNeural +12% is the automatic fallback (FAL_KEY missing or fal fails after retries); cost ≈ $0.08/video ≈ $2.5/mo; short45 measured duration(s); note for Phase 2: "the 756-char 45s fixture ran 49.9s on Brian v3 — scripts should target ~680 characters for ~45s (SCRIPT-02 target ~45s, hard cap 60s); do not change prompts now"; AI disclosure: containsSyntheticMedia stays true. Keep the existing Ryan comparison table as fallback history.
    - 01-CONTEXT.md D-04: append a second superseded note: "(Superseded again 2026-12-02: primary voice is ElevenLabs Brian eleven-v3 via fal.ai; Ryan +12% retained as edge fallback — see docs/BRAND.md.)"
    - CLAUDE.md Constraints Budget line: "Near zero — Claude Haiku API (~$1–3/mo) + ElevenLabs via fal.ai TTS (~$2–3/mo, edge-tts free fallback); free GitHub Actions minutes". Only edit that line.
    - .planning/PROJECT.md Key Decisions table: add row "2026-12-02: Primary TTS = ElevenLabs Brian (eleven-v3) via fal.ai, edge Ryan +12% fallback | Owner auditioned samples; markedly more natural; ~$2.5/mo within budget; fallback keeps pipeline hands-off | Adopted".
    - .planning/STATE.md Decisions list: add "- [2026-12-02] Quick 261202-lxl: TTS primary = ElevenLabs Brian eleven-v3 via fal.ai (FAL_KEY secret), edge Ryan +12% automatic fallback; Phase 2 scripts should target ~680 chars for ~45s." Also add the quick task to any "Quick Tasks Completed" table if STATE.md has one.

    5. Secret hygiene check before commit: `/usr/bin/git diff --cached | grep -c "$(head -c 12 ~/.config/why-of-habits/fal_key)"` must be 0 (run without printing the key), and `bash scripts/secret-scan.sh` passes.

    6. Commit with /usr/bin/git (stage explicit paths, message via `commit -F <scratchpad>/msg.txt`, message ends with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"). Logical commits are fine (feat(audio)… / chore(fixtures)… / docs…). Then `/usr/bin/git push origin main`.
  </action>
  <verify>
    <automated>cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && node -e 'const w=require("./fixtures/short45/words.json");if(w.provider!=="elevenlabs-fal"||w.voice!=="Brian")process.exit(1)' && pnpm vitest run && pnpm run smoke && grep -q "secrets.FAL_KEY" .github/workflows/render-bench.yml && grep -q "Brian" docs/BRAND.md && gh secret list --repo sulmanpucit/the-why-of-habits | grep -q FAL_KEY</automated>
  </verify>
  <done>short45 (and short75 if ≤ ~85s) fixtures are Brian/eleven-v3 audio with words.json provider=elevenlabs-fal; tests + smoke pass; FAL_KEY secret set and wired only into the fal TTS step; docs and decision records updated; commits pushed to origin main with no key material.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| runner -> fal.run | API key leaves process in Authorization header; response JSON is untrusted |
| fal audio URL -> runner | Downloaded bytes written to disk |
| repo/CI logs | Public-facing logs and committed files |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-lxl-01 | Information disclosure | falElevenLabs.ts errors/logs, tts.ts log | mitigate | Error messages include only status + truncated body; never interpolate key/headers; unit test asserts error text lacks the key; CLI log prints provider/voice/model only |
| T-lxl-02 | Information disclosure | git commits / workflows | mitigate | Key read from env only; secret set via stdin redirect; FAL_KEY scoped to a single step env; pre-commit grep of staged diff for key prefix + secret-scan.sh |
| T-lxl-03 | Tampering | fal response JSON | mitigate | Require audio.url + non-empty timestamps, check equal array lengths in falCharsToTimings, validateTimings against probed duration |
| T-lxl-04 | Denial of service | fal outage / quota | mitigate | p-retry then automatic edge-tts fallback recorded in words.json (fallbackFrom/fallbackReason) |
| T-lxl-05 | Tampering | audio download URL | accept | URL comes from authenticated fal response over HTTPS; file only consumed by ffprobe/Remotion |
</threat_model>

<verification>
- `pnpm vitest run` green (no network: fal tests use injected fetch; no-key path proven not to call fetch)
- `pnpm run smoke` green on regenerated short45
- fixtures/short45/words.json provider=elevenlabs-fal, voice=Brian, model=fal-ai/elevenlabs/tts/eleven-v3
- `FAL_KEY= pnpm run pipeline tts --script fixtures/smoke/script.json --out-dir <scratchpad>/edge-fb` logs fallback + provider=edge (manual sanity run of fallback path, requires edge venv)
- No key material in git history of this change
</verification>

<success_criteria>
- ElevenLabs Brian (eleven-v3 via fal) is the default narration; edge Ryan +12% fallback is automatic and recorded
- Existing fixtures/schemas backward compatible
- Docs, D-04 note, CLAUDE.md budget line, PROJECT.md Key Decisions row, STATE.md decision line updated; ~680-char script-length note recorded for Phase 2; containsSyntheticMedia stays true
- Changes pushed to origin main
</success_criteria>

<output>
Create `.planning/quick/261202-lxl-elevenlabs-fal-tts-provider/261202-lxl-SUMMARY.md` when done
</output>
