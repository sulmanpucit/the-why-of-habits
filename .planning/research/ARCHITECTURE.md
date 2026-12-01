> **Scope note (2026-12-01):** v1 is YouTube Shorts only. Instagram/TikTok material below is historical research kept for a possible v2 (see PROJECT.md).

# Architecture Research

**Domain:** Automated faceless short-form video pipeline (Remotion + Claude Haiku + free TTS + GitHub Actions + YouTube/Instagram/TikTok APIs)
**Researched:** 2026-11-30
**Confidence:** MEDIUM. The overall structure is a well-trodden pattern (HIGH). Specific platform behaviors (Instagram fetching GitHub release URLs, Actions cron behavior, TikTok audit) come from training knowledge and PROJECT.md and were NOT re-verified against live docs in this pass (flagged LOW below).

## Standard Architecture

Typical pipelines of this kind are a **linear, file-based staged pipeline**: each stage reads one JSON artifact and writes the next, with a single run-manifest tracking progress. There is no server, queue, or database. This is the right shape for 1 video/day on free infrastructure.

### System Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│ TRIGGER: GitHub Actions cron (daily) + workflow_dispatch (manual/retry)│
└───────────────────────────────┬──────────────────────────────────────┘
                                │  concurrency group: "daily-pipeline"
┌───────────────────────────────▼──────────────────────────────────────┐
│ JOB 1: PRODUCE (content, no side effects outside run dir)             │
│  topic-store → script-gen → fact-check ──(reject→rewrite loop, max N)│
│        → variation-engine → tts+timing → scene-plan (VideoProps JSON) │
│        → metadata-gen                                                 │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ artifact: run dir (JSON + audio)
┌───────────────────────────────▼──────────────────────────────────────┐
│ JOB 2: RENDER (heavy; Remotion + Chromium + ffmpeg)                   │
│  render short.mp4 (~45s)  +  render tiktok.mp4 (61-75s)               │
│  → QA gate (duration, resolution, audio present, file size, not black)│
└───────────────────────────────┬──────────────────────────────────────┘
                                │ artifact: MP4s + manifest
┌───────────────────────────────▼──────────────────────────────────────┐
│ JOB 3: PUBLISH (side effects; per-platform, independent, idempotent)  │
│  review-gate check → [YouTube] [Instagram] [TikTok]  (parallel steps) │
│  each: check ledger → publish → write receipt (platform id) → ledger  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│ JOB 4: FINALIZE (always runs: `if: always()`)                         │
│  commit state to `state` branch │ open/update GitHub issue on failure │
└──────────────────────────────────────────────────────────────────────┘

State: state branch (topics.json, ledger/, runs/YYYY-MM-DD/manifest.json)
Secrets: GitHub Secrets (Anthropic key, YT/IG/TikTok tokens)
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Topic store | Backlog of habit topics with status (`queued/used/rejected`), dedupe against used topics and near-duplicates; picks next; can replenish backlog via Haiku periodically | `topics.json` (or JSONL); pure functions `pickNext()`, `markUsed()`; dedupe via normalized slug + Haiku "is this a duplicate of X" check when replenishing |
| Script generator | Produce structured script (hook, habit, explanation with named concept/study + citation, payoff) in two lengths from ONE source script | Haiku call with JSON-schema output (zod-validated); generate long version first, derive short by compression, so both share the same claims |
| Fact-checker | Second, separate Haiku call with an adversarial prompt: extract each claim, require named source, classify `supported / weak / myth`; reject or request rewrite; hard fail after N loops | Separate prompt + separate model call from generator (never self-grade in the same call); output `claims[]` w/ verdicts stored in manifest for audit. Caveat: an LLM checking an LLM has no ground truth; mitigate with a curated allowlist of concept/study names and a "hedged language" rule |
| Variation/style engine | Deterministically choose hook archetype, layout set, palette accent, pacing, scene composition for this video, avoiding recent choices | Seeded RNG (seed = date or topic id) + history window read from state ("not same layout as last 5"); outputs a `StylePlan`. Seed makes renders reproducible |
| TTS + timing | Generate voiceover and word-level timestamps | edge-tts (python, via CLI) emits MP3 + WordBoundary events; normalize to `{word,startMs,endMs}[]`; this is the **timing source of truth** for captions and scene cuts. Run as a subprocess from Node |
| Scene planner | Turn script + timings + StylePlan into `VideoProps` (scenes with frame ranges, text, icons, animation types) | Pure TS function; output validated by the same zod schema Remotion uses |
| Remotion compositions | Render `VideoProps` -> frames. Pure function of props; no network, no randomness | React components, `calculateMetadata` to size duration from props; scene library (kinetic text, icon reveal, comparison, stat), `Captions` component |
| Renderer | Bundle once, render both cuts with `@remotion/renderer` | Node script: `bundle()` -> `selectComposition()` -> `renderMedia()`; fixed concurrency; then QA probe with ffprobe |
| Metadata generator | Per-platform title/description/hashtags/AI-disclosure flags | Haiku call or templates; platform-specific length limits enforced in code, not trusted to the LLM |
| Publishers (x3) | One adapter per platform behind a common interface; auth refresh, upload, poll for processing, return platform post id | `Publisher { name; publish(input): Promise<Receipt> }`; each has its own retry/backoff and error classification (retryable vs fatal) |
| Scheduler | Daily trigger, manual re-run, concurrency control | GitHub Actions `schedule` + `workflow_dispatch` + `concurrency` |
| State persistence | Durable run history, ledger of receipts, topic status | JSON files committed to a dedicated `state` branch |
| Review gate | Switch that makes publish step wait for approval instead of auto-posting | Config flag (`REVIEW_GATE=on`); when on, Publish job targets a GitHub Environment with required reviewers (free for public repos; check plan limits for private) |
| Alerting | Surface failures without a server | Failure step opens/updates a GitHub issue (GitHub emails the owner); optional Slack/Discord/ntfy webhook; plus a "dead-man" check (see Pitfalls) |

## Recommended Project Structure

npm/pnpm workspaces monorepo. Keep it small: one app, a few shared packages. Do not split into microservice-style packages beyond these.

```
psychology-explained/
├── .github/workflows/
│   ├── daily.yml              # cron + dispatch: produce -> render -> publish -> finalize
│   ├── retry-publish.yml      # dispatch: re-publish a given run-id to platforms missing receipts
│   └── ci.yml                 # typecheck, unit tests, remotion still-render smoke test
├── packages/
│   ├── core/                  # shared types + zod schemas: Topic, Script, Claim, StylePlan, VideoProps, Manifest, Receipt
│   ├── content/               # topic store, script-gen, fact-check, variation engine, metadata-gen, LLM client + prompts
│   ├── audio/                 # tts wrapper, timing normalization
│   ├── video/                 # Remotion project: compositions, scenes, captions, theme, Root.tsx
│   ├── render/                # bundle/render orchestration + QA probe (depends on video)
│   ├── publishers/            # youtube/, instagram/, tiktok/, common interface, retry util
│   └── state/                 # ledger + manifest read/write, state-branch git ops, idempotency keys
├── apps/
│   └── pipeline/              # CLI entrypoints: `produce`, `render`, `publish`, `finalize`, `replenish-topics`
├── data/                      # (state branch only, not main) topics.json, ledger.json, runs/<date>/
├── prompts/                   # versioned prompt files (script, factcheck, metadata, topic-gen)
├── scripts/                   # one-off: oauth bootstrap helpers (YT refresh token, IG long-lived token)
└── package.json / tsconfig.base.json / pnpm-workspace.yaml
```

### Structure Rationale

- **core/ first:** zod schemas are the contract between stages and between pipeline and Remotion. `VideoProps` defined once, validated at both ends (schema also drives Remotion Studio props editor for dev).
- **video/ isolated from content/:** Remotion bundles with webpack/its own toolchain; keep it free of Node-only deps (anthropic SDK, fs). Compositions import only `core` types.
- **publishers/ separate from render/:** Job 3 should not need Chromium; install only what each job needs, speeding CI.
- **CLI per stage, not one monolith:** each Actions job calls one stage; a failed stage can be re-run alone (`workflow_dispatch` with run-id) and stages are locally runnable.
- **prompts/ as files:** diffable, versioned, recorded in manifest (`promptVersion`) for debugging quality regressions.
- **data/ on a `state` branch:** see below.

## Architectural Patterns

### Pattern 1: Run manifest as single source of pipeline truth

**What:** One `runs/<YYYY-MM-DD>/manifest.json` records stage status (`pending/done/failed`), inputs hashes, topic id, script version, claims verdicts, artifact paths, and per-platform receipts. Every stage reads it, does work only if its stage isn't `done`, then updates it.
**When to use:** Always here; makes resume/retry trivial.
**Trade-offs:** Slight bookkeeping; huge gain in debuggability and idempotency.

```typescript
type Stage = 'topic'|'script'|'factcheck'|'tts'|'render'|'publish';
interface Manifest {
  runId: string;            // e.g. 2026-12-01 (one run per day = natural idempotency key)
  topicId: string;
  stages: Record<Stage, {status:'pending'|'done'|'failed'; at?:string; error?:string}>;
  receipts: Partial<Record<'youtube'|'instagram'|'tiktok', {postId:string; url?:string; at:string}>>;
}
```

### Pattern 2: Deterministic, props-driven rendering

**What:** All randomness (variation) happens upstream and is frozen into `VideoProps`. Remotion composition is a pure function of props. Both cuts are two props objects from one script.
**When to use:** Always. Allows re-render identical video, snapshot tests (`renderStill`), and a Studio preview with saved props.
**Trade-offs:** Requires a rich props schema up front.

### Pattern 3: Publish ledger + per-platform receipts (idempotency)

**What:** Before calling a platform, check `receipts[platform]` in the manifest/ledger for this `runId`. After success, write receipt immediately and push state. Write an `attempting` marker before the call so a crash mid-upload is detectable (and resolved by querying the platform, e.g. YouTube search/list of own uploads by title or custom tag in description, IG container status) rather than blindly re-posting.
**When to use:** Always for publishers; this is the double-post defense.
**Trade-offs:** The "crashed after upload, before receipt" window can't be eliminated, only detected. Prefer reconciliation (list recent own posts) over blind retry. Failure mode bias: an occasional missed post is better than a double post.

```typescript
async function publishOnce(p: Publisher, m: Manifest, assets: Assets) {
  if (m.receipts[p.name]) return;                 // already done
  await markAttempting(m, p.name);                // persisted before side effect
  const existing = await p.findExisting(m.runId); // reconcile (id embedded in description/title tag)
  const receipt = existing ?? await withRetry(() => p.publish(assets), {retryOn: isTransient});
  await writeReceipt(m, p.name, receipt);
}
```

### Pattern 4: Gate stages (fail closed)

**What:** Publish never runs unless: fact-check passed, QA probe passed, and review-gate (if on) approved. Any failure in Job 1/2 skips Job 3 (`needs:` + `if: success()`), and Job 4 reports.
**Trade-offs:** A bad day = no video that day; accept this (cadence is 1/day, skipping is cheap).

### Pattern 5: Platform-independent publish steps

**What:** YouTube, Instagram, TikTok publish independently (separate steps with `continue-on-error`, or a matrix). One platform failing (e.g., TikTok audit limits) must not block or roll back others. Retry workflow publishes only platforms without receipts.

## Key Decisions on the Questions Asked

### State persistence: recommended = dedicated `state` branch

| Option | Verdict |
|--------|---------|
| Commit JSON to `main` | Works, but pollutes history, triggers CI, and conflicts with code PRs. Avoid. |
| **Orphan `state` branch (recommended)** | Workflow checks it out into `data/` (second `actions/checkout` with `ref: state`), commits with GITHUB_TOKEN (`permissions: contents: write`). Clean separation, no CI triggers (GITHUB_TOKEN pushes do not trigger workflows), trivially inspectable, free. |
| Actions cache / artifacts | Not durable (cache eviction ~7 days unused / 10 GB; artifacts expire, default 90 days). Use artifacts only for passing files between jobs. |
| GitHub Issues/Variables as KV | Possible for tiny state (a repo variable for "last published runId"); too clumsy for topic backlog. Optionally use as secondary heartbeat. |
| External free DB (Cloudflare KV/D1, Supabase, Turso) | Better concurrency semantics, but adds a second account/secret/failure surface. Revisit only if state outgrows JSON (it won't at 1 video/day: ~365 small records/year). |

Rules: `concurrency: {group: daily-pipeline, cancel-in-progress: false}` serializes runs; always `git pull --rebase` before push; commit state in the always-run Finalize job AND immediately after each receipt write (so a later crash cannot lose it). Keep MP4s OUT of git.

### Large MP4s and artifacts

- Pass between jobs with `actions/upload-artifact` / `download-artifact` (short `retention-days`, e.g. 3-7; 2 MP4s of 1080x1920 at ~8 Mbps are ~30-70 MB each). Never commit video to git.
- Alternative that avoids artifact hops: render and publish in the **same job** (one runner, local files). Simpler and removes an artifact upload/download; trade-off is losing separate job-level retry. Recommended compromise: Produce+Render in one job (needs the heavy deps anyway), Publish as a second job fed by artifact; or collapse all if simplicity wins. Decide in the roadmap; both viable.
- Optionally archive finished MP4s as a GitHub Release asset on the repo (free, 2 GB/file limit) for the owner's records; not required.

### Instagram `video_url` hosting

Graph API Reels publishing historically requires `video_url` pointing to a publicly reachable file that Meta's servers fetch (server must support range requests / sane Content-Type), OR the **resumable upload** flow (`upload_type=resumable`, upload bytes to `rupload.facebook.com`) which needs no public hosting. Recommendation:

1. **Primary: resumable upload** straight from the runner (no third-party hosting, nothing public to leak). Confidence MEDIUM; verify in Meta docs during the Instagram phase and confirm it works for Reels with your app type.
2. **Fallback: temporary public URL.** Cloudflare R2 (free tier ~10 GB, zero egress) with a public bucket or presigned URL, delete the object after publish (or lifecycle rule 1 day). GitHub Release asset URLs redirect to a signed objects.githubusercontent.com URL; whether Meta's fetcher follows that reliably is unverified (LOW), so do not depend on it without testing. Repo raw URLs cap at 100 MB and need a public repo.
3. Poll container `status_code` until `FINISHED` before `media_publish`; container creation is not publish, so a retry should reuse the container id stored in the manifest rather than creating a second one.

### TikTok

- Isolate behind the same `Publisher` interface with a `mode` config: `direct-post` (after audit passes) vs `inbox/draft upload` (video lands in the creator's TikTok app for manual publish) vs `disabled`. Until audit passes, direct posts are forced private (per PROJECT.md), so default to a mode that does not burn videos as permanent private posts. This is the highest-uncertainty integration; schedule it last and treat as optional-success.

### YouTube

- OAuth refresh token stored in Secrets; `videos.insert` resumable upload; embed a run tag in description for reconciliation; unverified API projects upload private until audit (PROJECT.md), so audit application should start early (long lead time) and runs in parallel with development. Mind quota (upload costs ~1600 units of default 10,000/day; fine for 1/day).

### Review gate

Implement as a config flag read at the start of Job 3. When on: Job 3 uses a GitHub Environment (`production`) with required reviewers so the run pauses until approved in the Actions UI; reviewers get notified by GitHub. Off by default (per PROJECT.md), but build it in Phase 1 of publishing since it is cheap and is the safety valve if a platform flags the channel. Also consider an auto-trip: if fact-check confidence is borderline, force gate for that run only.

### Alerting

- Failure in any job: Finalize opens or comments on a GitHub issue labeled `pipeline-failure` (dedupe by title per day), including stage, error, and run URL. Push webhook (Discord/Slack/ntfy) optional.
- Token expiry: log days-to-expiry for Instagram long-lived token (60 days; refresh job) and warn at <14 days. TikTok/YouTube refresh tokens can be revoked; surface auth errors as distinct, non-retryable alerts.
- Silent failure (cron not running): a separate lightweight weekly workflow checks that the ledger has a receipt within the last N days and opens an issue if not.

## Data Flow

```
topics.json ──pick──► Topic
Topic ──Haiku──► Script(long) ──derive──► Script(short)
Script ──Haiku(adversarial)──► Claims[] verdicts ──pass──► (else rewrite loop <=N, then abort run + alert, mark topic 'rejected')
history(state) + seed ──► StylePlan
Script ──edge-tts──► voice.mp3 + words[] timings (per cut)
Script + timings + StylePlan ──► VideoProps (short), VideoProps (tiktok)   [zod validated]
Script ──► Metadata per platform
VideoProps ──Remotion──► short.mp4, tiktok.mp4 ──ffprobe QA──► pass
MP4 + Metadata ──► Publisher(YT/IG/TT) ──► Receipt ──► manifest/ledger ──commit──► state branch
Any failure ──► issue/webhook
```

Direction is strictly forward; later stages never mutate earlier outputs (rewrite loops produce new versions `script.v2.json`). Cuts: generate the two cuts' TTS separately (different scripts) rather than speeding up one audio track, so timings are real.

### Key Data Flows

1. **Content flow:** Topic -> Script -> Claims -> VideoProps. All JSON, all schema-validated, all stored in the run dir for audit.
2. **Asset flow:** voice MP3 + MP4s move as artifacts (or same-job files); only small JSON goes to git.
3. **State flow:** manifest/ledger read at the start of each stage and written at the end; topic status updated only after publish succeeds (or run permanently fails), so a failed run does not burn a topic (or burns it explicitly as `rejected`).

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1 video/day (target) | Everything above; ~10-25 min runner time/day. Private repo free tier is 2,000 min/month (~600-750 min used); public repo standard runners are free. Render at 1080x1920 30fps with limited concurrency (runner has 2-4 vCPU, 7-16 GB RAM depending on runner type). |
| 2-5/day or more channels | Matrix by channel/topic; split render into parallel jobs; move state to a DB. Cadence increase also raises inauthentic-content risk, so this is not recommended. |
| Long-form later | Separate composition + pipeline; reuse core/content/publishers. Render time may exceed comfortable runner limits (6h job cap is generous, but memory is the issue). |

### Scaling Priorities

1. **First bottleneck:** Render time/memory on a 2-vCPU runner (TikTok 75s cut). Fix: lower concurrency, avoid heavy effects (blur/shadows), `--gl=angle`/swiftshader settings, pre-bundle, cache Remotion's Chromium download and node_modules.
2. **Second bottleneck:** Free-tier minutes if the repo is private. Fix: make repo public (code has no secrets) or trim render time.

## Anti-Patterns

### Anti-Pattern 1: Self-grading in one LLM call

**What people do:** Ask Haiku to "write a script and make sure it's accurate."
**Why it's wrong:** No independent check; fabricated study names pass.
**Do this instead:** Separate generator and verifier calls, verifier must quote the named source/concept and mark confidence; reject unsourced claims; keep verdicts in the manifest. Consider a retrieval step (e.g., querying a scholarly index such as Crossref/Semantic Scholar to confirm a cited paper exists) in a later phase.

### Anti-Pattern 2: Randomness inside Remotion components

**What people do:** `Math.random()` for layout variety in components.
**Why it's wrong:** Remotion renders frames in parallel across browser tabs, so output is inconsistent/flickery and non-reproducible.
**Do this instead:** Seeded variation upstream, frozen into props (Remotion's `random(seed)` if needed in-component).

### Anti-Pattern 3: Blind retry of publish steps

**What people do:** Wrap whole workflow in retry-on-failure.
**Why it's wrong:** Double posts (the channel-harming failure) when failure happened after upload succeeded.
**Do this instead:** Receipt ledger + reconcile-before-retry, per-platform independent retry.

### Anti-Pattern 4: Committing MP4s or mutable state to `main`

**What people do:** Commit outputs for "persistence."
**Why it's wrong:** Repo bloat (~100 MB/day pushes toward repo size limits), noisy history, merge conflicts.
**Do this instead:** State branch for JSON only; artifacts for media.

### Anti-Pattern 5: Coupling captions to estimated timing

**What people do:** Estimate word timings from character counts.
**Why it's wrong:** Drift; captions desync.
**Do this instead:** Use TTS word boundary events as truth; fallback to forced alignment (e.g., whisper.cpp on the generated audio) if the TTS provider lacks word timings. Note edge-tts is unofficial (reverse-engineered Edge endpoint) and can break without notice, so wrap TTS behind an interface with a fallback engine (e.g., Piper + whisper alignment). LOW-MEDIUM confidence on edge-tts long-term stability; verify current state.

### Anti-Pattern 6: One giant script

**What people do:** Single `main.ts` doing all stages.
**Why it's wrong:** No partial retry, hard to test, a failure at publish re-spends LLM and render.
**Do this instead:** Stage CLIs communicating via manifest + files.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Anthropic API (Haiku) | `@anthropic-ai/sdk`, JSON-schema/tool-use structured outputs, zod validation, 2-3 retries | Cache prompts; log token usage per run to manifest for budget tracking |
| edge-tts | Python CLI subprocess (`pip install edge-tts`) in same job | Unofficial; add fallback engine; pin version |
| Remotion | `@remotion/bundler` + `@remotion/renderer` in Node; needs Chromium + ffmpeg on runner | `npx remotion browser ensure`; cache; Remotion license: free for <=3 person orgs |
| YouTube Data API v3 | `googleapis`, OAuth refresh token, resumable upload | App audit required for public uploads; quota 10k/day |
| Instagram Graph API | REST: create container -> poll -> `media_publish` | Business/Creator account, long-lived token refresh (60d), resumable upload preferred |
| TikTok Content Posting API | REST, OAuth; direct-post vs inbox upload | Audit-gated; highest risk; isolate and make optional |
| GitHub (Actions, Issues, Environments) | `GITHUB_TOKEN`, `gh` CLI / Octokit | Scheduled workflows can be delayed (minutes to an hour at peak); schedules on repos with no activity for 60 days are auto-disabled (public repos), so the state-branch commits or a keepalive matter; verify current rules. Cron is UTC. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| content <-> audio | Script JSON in, `words[]` + MP3 out | Audio never calls LLM |
| content/audio -> video | `VideoProps` JSON (zod) only | The only contract Remotion sees |
| video -> render | Composition IDs + props | Render knows nothing about content |
| render -> publishers | MP4 path + Metadata JSON | Publishers know nothing about Remotion |
| all -> state | manifest/ledger via `state` package only | Single writer module avoids race/format drift |

## Suggested Build Order (dependencies)

1. **core schemas + state package + CLI skeleton + CI** (everything depends on contracts and manifest).
2. **Video package with hand-written props**: compositions, caption component, brand theme, render script with fixtures. Highest-risk technical piece for look/quality; de-risks render time on a Actions runner early (run a render in Actions in this phase).
3. **audio (TTS + word timings)** feeding real props into step 2.
4. **content: topic store -> script-gen -> fact-checker (with reject loop)** then **variation engine + scene planner** (variation needs real scenes in the library to choose from, so it follows step 2).
5. **metadata generator + render QA gate** -> a complete local "produce a video" path end to end, no publishing.
6. **YouTube publisher** (+ start API audit application at project start, since lead time is external) with ledger/idempotency + state-branch persistence.
7. **Scheduler/workflow wiring + finalize/alerting + review gate** (dry-run mode that stops before publish; run several days in dry-run).
8. **Instagram publisher** (Meta app setup, token refresh, resumable upload or R2 fallback).
9. **TikTok publisher** (audit-dependent; draft-upload fallback).
10. **Hardening:** heartbeat/dead-man check, token-expiry alerts, variation tuning, topic replenishment.

Rationale: the video quality and render feasibility on free runners are the make-or-break risks, so they come before platform plumbing; publishers are last because each has external approval lead times that should be started in parallel (YouTube audit, Meta app review, TikTok audit) but integrated only when videos exist. A **dry-run mode** (produce + render + QA, no publish) should exist from the start.

## Research Flags

- Instagram resumable upload for Reels and Meta fetch behavior on redirecting URLs: verify in official docs (phase-level research).
- TikTok audit requirements and the inbox/draft path: needs deeper research.
- edge-tts current reliability and alternatives with word timestamps: verify.
- GitHub Actions schedule auto-disable and free-tier limits: verify current values.
- Remotion on GitHub-hosted runners (Chromium flags, memory, render times for 75s at 1080x1920): benchmark early.

## Sources

- PROJECT.md (/Applications/MAMP/htdocs/psychology-explained/.planning/PROJECT.md): constraints and platform notes (HIGH for project facts).
- Training knowledge of Remotion, GitHub Actions, Meta Graph API, YouTube Data API patterns (MEDIUM/LOW; not re-verified live in this session).
- Not consulted this session: Context7 / official docs (recommend verification per Research Flags).

---
*Architecture research for: automated faceless psychology-shorts pipeline*
*Researched: 2026-11-30*
