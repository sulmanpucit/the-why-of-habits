> **Scope note (2026-12-01):** v1 is YouTube Shorts only. Instagram/TikTok material below is historical research kept for a possible v2 (see PROJECT.md).

# Domain Pitfalls

**Domain:** Automated faceless psychology-shorts pipeline (Remotion + Claude Haiku + edge-tts, GitHub Actions, YouTube Shorts / Instagram Reels / TikTok)
**Researched:** 2026-11-30
**Overall confidence:** MEDIUM. This file was written without live web verification. Claims come from training knowledge plus the project's own 2026-11-30 research notes in PROJECT.md. Every item carries a confidence tag. Re-verify the LOW and MEDIUM items against the official docs linked in Sources before the phase that depends on them.

---

## Critical Pitfalls

Mistakes that cause a rewrite, a channel-level ban, or silent "published nothing" failures.

### Pitfall 1: Channel-level "inauthentic content" enforcement on a templated daily feed
**What goes wrong:** YouTube demonetizes or removes the whole channel (not only single videos) because every video shares one structure, voice, layout, and cadence. The pipeline's anti-template requirement is the main defense and is easy to fake.
**Why it happens:** The pipeline is deterministic. Same hook formula, same scene components, same TTS voice, same caption style, same upload time. Varying only the color accent is cosmetic and is not what reviewers or classifiers see. Since the policy was renamed in July 2025, enforcement is channel-level (per PROJECT.md).
**Consequences:** YPP rejection or removal, and the channel is dead after months of investment. A channel-level strike usually cannot be fixed by deleting videos.
**Prevention:**
- Vary structure, not just styling: several script archetypes (myth-bust, "you do X because Y", experiment story, counterintuitive question), 8-12+ scene compositions, and different narrative lengths. Run a similarity check (embedding or n-gram) of each new script against the last N scripts and reject near-duplicates.
- Each video must carry real added value: a named concept or study, a concrete example, a specific takeaway. Do not pad with generic filler.
- Keep the optional review gate wired from day one, even if it is off by default. It is the only mitigation if a platform warns the channel.
- Never batch-publish a backlog. Publish at the 1/day cadence with jittered times.
**Detection:** YPP review result or "reused content" or "inauthentic content" notice in Studio. A sudden drop to near-zero impressions after a stable period. Two consecutive videos whose script similarity score exceeds your threshold.
**Phase:** Script generation + variation engine (early), and a similarity-gate step in the pipeline (before publish).
**Confidence:** MEDIUM (policy per PROJECT.md and YouTube help pages; exact classifier behavior is unknowable).

### Pitfall 2: Unverified/unaudited API projects publish privately and no one notices
**What goes wrong:** The pipeline "succeeds" (200 OK from every API) but every video is private or self-only. Days or weeks of content are invisible and, on TikTok, stay private permanently.
**Why it happens:**
- YouTube Data API: `videos.insert` from API projects created after 28 July 2020 that have not passed the API Services compliance audit forces uploads to private.
- TikTok Content Posting API: unaudited clients can only post with `SELF_ONLY` visibility, and posts made during that period remain private even after audit approval. Personal-use apps may not pass audit.
- Instagram Graph API: app review is needed for `instagram_content_publish` for other users' accounts. For your own account with app-role users in development mode, publishing generally works without review, but verify this.
**Consequences:** Wasted backlog. The "shorts posted before the Shorts monetization module is accepted don't earn retroactively" rule compounds it.
**Prevention:**
- Make "public visibility confirmed" a pipeline success condition. After upload, poll `videos.list?part=status` and assert `privacyStatus == public`. For Instagram, fetch the media permalink. Fail the run loudly otherwise.
- Start the YouTube audit request in the first phase because it has lead time (the form takes days to weeks). Until it clears, treat YouTube publishing as "not live" and do not burn topics.
- Do not treat TikTok as v1-critical. Build the TikTok step behind an adapter with a fallback (manual upload of the rendered file via a notification or artifact, or TikTok's inbox/draft upload endpoint, which creates drafts the owner publishes by hand). Do not post anything via an unaudited client that you want public.
- Do not mark a topic as consumed in the backlog until the publish is confirmed public.
**Detection:** The first uploaded video is private. TikTok API response shows privacy-level restrictions. Instagram error about permissions or app mode.
**Phase:** Platform-publishing phase, with the audit/app-review applications started in the foundation phase.
**Confidence:** HIGH for the YouTube and TikTok private-by-default behavior (matches PROJECT.md and official docs); MEDIUM for Instagram dev-mode behavior.

### Pitfall 3: OAuth tokens that expire silently
**What goes wrong:** A pipeline that ran for a week stops publishing. Refresh tokens are revoked.
**Why it happens:**
- A Google OAuth consent screen left in "Testing" status with an external user type issues refresh tokens that expire after 7 days. The fix is to publish the app to "In production". Unverified production apps with sensitive scopes show a warning screen but their tokens are not subject to the 7-day expiry.
- Google also revokes refresh tokens that go unused for 6 months, when the user changes their password (for certain scopes), or when the per-client token limit is exceeded. Re-running the consent flow repeatedly can invalidate older tokens.
- Instagram/Meta long-lived tokens last about 60 days and must be refreshed before expiry (and only after they are at least 24h old). Missing a refresh means manual re-auth.
- TikTok access tokens last about 24h, and refresh tokens about 1 year; the refresh response can return a new refresh token that you must store.
- GitHub Secrets are write-only from the workflow. If a refresh rotates a token, the pipeline cannot update the secret with the default `GITHUB_TOKEN`.
**Consequences:** Silent gaps in publishing, since scheduled runs just fail.
**Prevention:**
- Move the Google consent screen to "In production" before generating the long-lived refresh token.
- Add a daily "token health" step that refreshes every token and fails loudly (GitHub issue) at least 14 days before expiry.
- For tokens that rotate (TikTok, Meta), decide where the rotating state lives: a PAT-backed secret update via `gh secret set` / the REST API (needs a fine-grained PAT with secrets scope), or encrypted state committed to the repo. Do not rely on `GITHUB_TOKEN` to write secrets.
- Document the manual re-auth runbook.
**Detection:** `invalid_grant` errors. Meta error code 190. First failure after exactly 7 days.
**Phase:** Foundation/auth phase.
**Confidence:** HIGH for Google 7-day testing expiry (named in the research question and official docs); MEDIUM for Meta and TikTok token lifetimes (verify the current numbers).

### Pitfall 4: GitHub Actions scheduled workflow quietly stops
**What goes wrong:** After 60 days with no repository activity, GitHub disables scheduled workflows (public repos; the notice applies to schedule triggers). The daily job simply stops, with no failure signal.
**Why it happens:** An automated repo that never gets human commits looks inactive. Also, cron is best-effort: runs are delayed at peak times (top of the hour is worst), sometimes by 15-60+ minutes, and occasionally skipped.
**Consequences:** Lost days. A hard dependency on "exactly 9:00 posting" breaks.
**Prevention:**
- Schedule at an odd minute (for example `17 13 * * *`), never `0 * * * *`.
- Make runs idempotent and tolerant of lateness. "Publish today's video if not already published" is safe to re-run. Use a second backup cron entry that no-ops if today's video already exists.
- Keep the repo "active": a state-commit step is a candidate, but commits made by `GITHUB_TOKEN` or a bot may not count as activity (LOW confidence; verify). The fallback is a keepalive workflow that calls the API to re-enable the workflow, or a calendar reminder.
- Add an external dead-man's switch: a healthcheck ping (for example healthchecks.io free tier) after each successful publish that alerts if there is no ping within 26h. This catches disabled workflows, which in-repo alerting cannot.
- Do not depend on issue-creation alerts from within the workflow only, since a disabled workflow cannot report itself.
**Detection:** Actions tab shows a "scheduled workflows disabled" banner. No run entries for a day.
**Phase:** Orchestration/CI phase.
**Confidence:** HIGH for the 60-day rule and cron delay; LOW on whether bot commits reset the timer.

### Pitfall 5: Pop-psychology myths and debunked studies in LLM scripts
**What goes wrong:** Haiku writes a confident script around a replication-failure result such as power posing (hormonal claims), ego depletion, Stanford prison experiment as proof of "situational evil", the Marshmallow test as destiny, learning styles, "10,000 hours", left/right-brain, the Mozart effect, Dunning-Kruger as "dumb people think they're smart", facial feedback as settled, priming effects (elderly walking study), growth mindset effect sizes, or "we only use 10% of our brain". It also invents study names, authors, years, and statistics.
**Why it happens:** LLMs reproduce the popular framing, which is where the viral volume is. Everyday-habit topics (like the chair example) are often weakly supported and invite fabricated "a 2014 study found". An LLM fact-checking its own output is circular, since the same model believes the same myth.
**Consequences:** Reputational damage (comment sections punish this), possible misleading-content flags, and no differentiation from the thousands of myth-spreading channels. It also invalidates the project's Core Value.
**Prevention:**
- Keep a curated denylist and "needs hedging" list of known replication-crisis findings that is checked before render. The checker prompt gets the list explicitly, and a keyword match forces rewrite or rejection.
- Require structured claims output: each claim carries concept name, citation (author, year), and a evidence-strength label (robust / mixed / contested / speculative). Script language is bound to the label ("research suggests", "one idea is", never "science proves").
- Verify citations outside the LLM when feasible. A free Crossref or Semantic Scholar API lookup that confirms the paper exists and the year/authors match is cheap and catches fabricated studies. Reject on non-match.
- Use a separate "adversarial reviewer" prompt ("find reasons this is a myth or failed replication") rather than a confirmation prompt. Use a stronger model for the checker if the budget allows, since fact-check volume is a single call per day.
- Allow topics to be framed as "social norm / habit explanation, partly speculative" and say so on screen. Honest hedging is a differentiator.
- Spot-audit a sample weekly via the review gate, and log all rejected claims for tuning.
**Detection:** Comments saying "this was debunked". Citations that fail the Crossref lookup. The checker approving 100% of scripts (a sign it is not working).
**Phase:** Script + fact-check phase (needs deeper research on the curated myth list and citation verification).
**Confidence:** HIGH that these are replication-problem findings; MEDIUM on the mitigation design.

### Pitfall 6: Duplicate cross-posting and automation signals leading to bans or suppression
**What goes wrong:** The same file goes to all three platforms at the same second, carrying another platform's watermark, from a datacenter IP with scripted API behavior. Reach is suppressed or the account is restricted.
**Why it happens:** Reels and TikTok both deprioritize visibly watermarked content from other apps. Sharing a TikTok-watermarked download to Reels is the classic trigger. The pipeline renders its own files, so it avoids third-party watermarks, but a baked-in channel watermark or a logo in a platform's UI-safe area is still a risk. Identical metadata everywhere also reads as spam.
**Consequences:** Reduced distribution, API access revoked, or account restriction.
**Prevention:**
- Upload only clean renders from the source, never re-download from another platform. Do not burn platform logos or "@handle" overlays that look like another app's watermark.
- Per-platform titles, captions, and hashtag sets (the metadata step already plans this). Stagger post times by hours, with jitter.
- Respect the safe zones for each platform UI (captions not under the Shorts/Reels/TikTok bottom overlays).
- Use official APIs only. Never use unofficial scrapers, browser automation, or the private Instagram or TikTok APIs, which are the main route to account bans.
- Do not use new, un-warmed accounts to post daily with API only. Spend the first weeks with normal account setup (profile, bio, avatar, some manual activity).
**Detection:** Views stuck at near-zero on one platform while others work. Notice about "suspicious activity" or restricted features.
**Phase:** Metadata + publishing phases.
**Confidence:** MEDIUM.

---

## Moderate Pitfalls

### Pitfall 7: AI-content disclosure labels missed or wrongly applied
**What goes wrong:** Either the platform's required label is not set (risking enforcement), or it is over-applied and tags the content "AI-generated" unnecessarily.
**Details by platform (re-verify each, the rules change often):**
- **YouTube:** Creators must disclose "altered or synthetic content" when it is realistic (real person's likeness or voice, realistic events or places). Clearly unrealistic/animated content, and productivity assistance (script help), do not require it. A generic TTS narrator over motion graphics is probably not in scope, but check the Studio upload checklist. The `videos.insert` API has a `status.containsSyntheticMedia` field (verify the current name) that the pipeline should set explicitly, true or false by policy.
- **TikTok:** Requires labeling realistic AI-generated content. The Content Posting API exposes an AIGC disclosure setting (field `is_aigc`, LOW confidence on exact name). TikTok also auto-labels content carrying C2PA metadata.
- **Instagram/Meta:** "AI info" labels are applied automatically from C2PA/IPTC signals or by self-disclosure. Motion graphics should not trigger it, but metadata from some tools might.
**Prevention:** Decide a disclosure policy once (AI-written script and synthetic TTS voice; not realistic imagery) and encode it per platform. Include a short "script and voice AI-assisted" line in the description. Err toward disclosing the synthetic voice if any platform question is ambiguous, since disclosure penalties are small and undisclosed-enforcement penalties are not. Re-check the API fields at the time of integration.
**Detection:** Studio warnings. Unexpected "AI info" label on a Reel.
**Phase:** Publishing + metadata phases (needs a short deeper-research task on current field names).
**Confidence:** MEDIUM for YouTube/Meta policy, LOW for TikTok API field names.

### Pitfall 8: edge-tts breaks, or sounds robotic and gets down-ranked
**What goes wrong:** edge-tts is an unofficial client for Microsoft Edge's read-aloud endpoint, not a supported product. Failures include 403 errors after Microsoft changed the request token (Sec-MS-GEC), blocked or rate-limited datacenter IPs (GitHub runners), and library breakage until updated. Also, recent edge-tts versions may only return sentence boundaries rather than word boundaries (MEDIUM confidence; check release notes), which breaks word-by-word caption sync.
Audio quality: a flat robotic voice with default prosody is the signature of low-effort channels, and viewers swipe away in the first seconds. It also contributes to the "templated" fingerprint when every video uses the same voice.
**Prevention:**
- Pin the edge-tts version, and run a daily TTS smoke test in CI before the render.
- Do not depend on engine-provided word timings. Generate captions via forced alignment of the output audio (for example whisper.cpp or faster-whisper tiny/base model on CPU, or Remotion's `@remotion/captions` / whisper tooling) so any TTS engine can be swapped. Keep a `TtsProvider` interface.
- Keep a fallback chain: edge-tts, then Piper (offline, open-source neural voices, runs in CI) as the second provider. Cache audio keyed by script hash.
- Improve naturalness: use the neural "multilingual/Aria/Andrew/Ava"-class voices, SSML-like rate/pitch adjustments, sentence-level pauses, and write scripts for speech (short sentences, contractions, no symbols). Normalize loudness (about -14 LUFS) and add a light compressor.
- Rotate among 2-3 voices by topic category in moderation so the channel is consistent but not identical.
- Verify the license/terms: Microsoft's endpoint is not licensed for commercial redistribution of speech (LOW confidence, flag as risk). Piper voices with permissive licenses are the lower-risk long-term path.
**Detection:** TTS step timing out or 403. Word timings that are absent or sentence-length.
**Phase:** Audio/TTS phase.
**Confidence:** MEDIUM.

### Pitfall 9: Remotion rendering fails or is flaky in GitHub Actions
**What goes wrong:** The render passes locally and fails in CI: missing fonts, Chrome download or missing shared libraries, out-of-memory kills, and timeouts.
**Specifics:**
- **Chrome:** Remotion downloads Chrome Headless Shell on first run. A fresh runner may need system libs (`libnss3`, `libatk-bridge2.0-0`, `libgbm1`, `libasound2`, etc., see the Remotion Linux dependencies page). Cache the browser, or call `npx remotion browser ensure` explicitly.
- **Fonts:** Local-only fonts do not exist on the runner, so text silently falls back. Use `@remotion/google-fonts` or `staticFile()` bundled fonts with `loadFont`, and wait for fonts via `delayRender`. Emoji and some icons need an emoji font on Linux (install `fonts-noto-color-emoji`) or use SVG/Lottie icons instead of emoji.
- **Memory/CPU:** Standard ubuntu runners (2 vCPU on private repos / 4 on public, about 7-16 GB RAM, which varies by plan) can OOM with high concurrency at 1080x1920. Set `--concurrency` conservatively (1-2), avoid heavy CSS effects (blur, large box-shadow, big filter chains), which are very slow in headless Chrome, and keep component trees light.
- **Timeouts:** `delayRender` defaults to a 30s timeout. Per-frame image/asset loads from the network time out. Preload assets locally. Set explicit job `timeout-minutes` (for example 30) so a hung render does not consume the monthly quota.
- **Two renders per topic:** The 45s and 61-75s cuts double the render time. Estimate with real runs: Remotion CPU renders of a 60s 30fps 1080x1920 video can take several minutes on 2-4 cores. Measure early.
- **Determinism:** Random variation must be seeded (`random('seed')` from Remotion), not `Math.random()`, because frames render in parallel and in separate tabs, which causes flicker and visual inconsistency.
- **Minutes quota:** Private repos get 2,000 free minutes/month on Linux. A 20-30 minute daily job is about 600-900 minutes, which fits, but retries add up. Public repos have free minutes but expose all code (secrets stay safe; the prompt/design is public).
**Prevention:** Build a "CI smoke render" (2-second composition) as the first workflow, using the same Docker/ubuntu image and cached browser. Pin Remotion and Node versions. Upload the render as an artifact for debugging. Consider `@remotion/renderer` `renderMedia` with `chromeMode`/GL option `angle` if the default is slow (verify flags in current docs).
**Detection:** Blank or fallback-font frames, SIGKILL exit 137, "Timed out" errors from delayRender.
**Phase:** Rendering phase (early spike), CI phase.
**Confidence:** MEDIUM (Remotion specifics should be re-checked against current docs via Context7).

### Pitfall 10: Music copyright claims and Content ID
**What goes wrong:** Background music from "free" libraries triggers Content ID claims, which kills monetization on that video or gets it muted/blocked. Claims can arrive months later. Platform-supplied commercial sound libraries are not available to API uploads on TikTok.
**Prevention:** Prefer no licensed music at all. Options in order of safety: (1) music synthesized in your own code (simple generative ambient pads and pulses via Tone.js/ffmpeg or pre-generated stems you own); (2) tracks CC0/public domain with a recorded license and source URL per file; (3) YouTube Audio Library tracks, which are safe on YouTube only, with license terms that vary per platform. Keep a manifest (`music-licenses.json`) and never use a track not in it. Keep music well under the voice (-20 dB) so claims are less likely to match. Avoid trending sounds entirely, since the API cannot attach them anyway.
**Detection:** "Copyright claim" notice in Studio, and Content ID matches in the video's Checks tab (visible within minutes of upload, so check after publish).
**Phase:** Audio/render phase.
**Confidence:** MEDIUM.

### Pitfall 11: Shadowban / low-distribution signals misread or ignored
**What goes wrong:** Views are stuck at about 0-200 per video and the team changes the wrong variable, or concludes the algorithm is broken.
**Why it happens:** Retention in the first 1-3 seconds drives distribution. Weak hooks, slow intros, text-heavy slides, and a flat voice cause swipe-away. Platform-specific causes: Hashtag stuffing (especially on Instagram), banned or irrelevant hashtags, recycled watermarks, posting identical text.
**Prevention:** Hook within 1 second visually and verbally. Aim for a loop-friendly ending. Use 3-5 relevant hashtags, not 30. Track per-video retention and swipe-away through the YouTube Analytics API (it is available) and store it in the repo, then use it to rank hook archetypes. Do not run a view-botting or engagement-bait strategy.
**Detection:** Average view duration under 50% of video length for 10+ videos. Impressions without views. Persistent "Shorts feed" share near zero.
**Phase:** Variation engine + metadata, and a later feedback loop phase.
**Confidence:** MEDIUM (algorithm behavior is only partially public).

### Pitfall 12: Instagram publishing constraints missed
**What goes wrong:** Instagram Reels publishing via the Graph API needs the video at a publicly reachable URL (or resumable upload), a Business/Creator account linked to a Facebook Page, and container-status polling before `media_publish`. Publishing before the container reaches `FINISHED` fails. A private GitHub artifact URL is not fetchable by Meta.
**Prevention:** Use the resumable-upload flow where supported, or host the file at a temporary public URL (for example a GitHub Release asset or temporary storage) and delete it afterward. Poll status with backoff. Honor the content publishing limit (about 50 API posts per 24h, ample for 1/day). Enforce Reels specs (9:16, H.264/AAC, length limits, file size limits; check current limits).
**Phase:** Instagram publishing phase.
**Confidence:** MEDIUM.

### Pitfall 13: Run state in the repo causes race conditions and secrets/data leakage
**What goes wrong:** Concurrent or retried runs double-publish a topic, or a failed run leaves a topic marked used (or an unmarked one that was already posted). Large rendered videos committed to git bloat the repo.
**Prevention:** Use a `concurrency:` group in the workflow so only one run executes. Record a per-day, per-platform publish ledger (state machine: planned, rendered, uploaded, confirmed-public) and make each platform step independently idempotent, so a retry only posts to the platforms that failed. Commit only small JSON state, never video files. Store videos as workflow artifacts with short retention. Do not log tokens. If the repo is public, remember that the topic backlog and prompts are public.
**Phase:** Orchestration phase.
**Confidence:** HIGH (general engineering).

---

## Minor Pitfalls

### Pitfall 14: Metadata and title issues
**What goes wrong:** Clickbait titles that over-promise ("scientists discovered...") on an unverified claim, hashtags inconsistent with the topic, and descriptions that are copy-pasted. **Prevention:** Generate titles from the hedged claim list. Keep `#Shorts` on YouTube only as an optional hint. Vary description structure. Include a source citation in the description, which also supports the value-added argument.

### Pitfall 15: Length and format specs
**What goes wrong:** YouTube Shorts allow up to 3 minutes now (verify), but the 45s cut is the performance target. A TikTok cut needs to be over 60s for Creator Rewards, while longer versions usually retain worse. **Prevention:** Treat the 61-75s cut as an experiment and track its retention. Do not pad the long cut with filler, because that is an inauthentic-content signal.

### Pitfall 16: Cost and quota surprises
**What goes wrong:** Haiku retries on rejected scripts multiply cost. YouTube Data API quota: `videos.insert` costs about 1,600 units against a 10,000/day default, which is fine at 1/day but fails if retries loop. **Prevention:** Cap retries (for example 3 script attempts, then skip the day and alert).

### Pitfall 17: Accounts registered in the wrong country or identity mismatch
**What goes wrong:** Payouts block (per PROJECT.md). **Prevention:** Verify identity, tax, and bank information at account creation, not after reaching thresholds.

---

## Cold-Start Growth Expectations

| Expectation | Reality | Planning implication |
|-------------|---------|---------------------|
| YPP via 10M Shorts views in 90 days | Very hard for a new faceless channel. Most channels will not reach this early. The alternative threshold is 1,000 subs plus 4,000 watch hours, which Shorts alone rarely accumulate | Treat monetization as a 6-18 month outcome, not a v1 success criterion. Success for v1 is "published daily, accurate, not flagged". |
| Shorts RPM about $0.01-0.07 per 1K views | Payouts are tiny even at scale (per PROJECT.md) | Do not size effort around platform payouts. Funnel to affiliate and long-form later. |
| TikTok Creator Rewards | Needs follower, view, and originality thresholds, in about 8 countries | Treat as a later milestone. |
| Instagram bonuses | Invite-only | Treat as a brand-deal funnel only. |
| Early views | New accounts often get tens to a few hundred views per video for weeks. A single hit is luck, not a system | Set review checkpoints at 30/60/90 days based on retention data, not views. |

**Prevention:** Define success metrics for each milestone that the pipeline controls (uptime, accuracy rejection rate, public-confirmation rate) rather than ones it does not (views, revenue).

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| Foundation / accounts / auth | Test-mode OAuth 7-day expiry (3); audit lead times (2); identity mismatch (17) | Publish OAuth app to production first. File the YouTube audit and TikTok audit applications on day one. |
| Topic engine + scripts | Myth content and fabricated citations (5); template sameness (1) | Myth denylist, structured claims, Crossref verification, similarity gate. |
| Fact-check | Same-model circular review (5) | Adversarial prompt plus external citation lookup. |
| TTS + captions | edge-tts breakage and missing word timings (8) | Provider interface, forced alignment, Piper fallback, smoke test. |
| Music/audio | Content ID claims (10) | Own-synthesized or CC0 with manifest, or no music. |
| Remotion renderer | CI fonts, Chrome, memory, determinism (9) | CI smoke render first, seeded randomness, concurrency cap, timeouts. |
| Variation engine | Cosmetic-only variation (1) | Structural variety in archetypes and scenes, with measurable similarity thresholds. |
| Metadata | Disclosure fields and cross-post duplication (6, 7) | Per-platform metadata, encoded AI-disclosure policy. |
| Publishing | Private-by-default (2), Instagram URL and status flow (12), token rotation (3) | Assert public status after upload. Resumable or public URL. Token health step. |
| Orchestration (GitHub Actions) | 60-day disable, cron drift, races, silent failure (4, 13) | Odd-minute cron, backup cron, concurrency group, idempotent ledger, external dead-man's switch. |
| Growth/feedback | Misreading shadowban signals, expecting early monetization (11, cold start) | Retention-based review checkpoints at 30/60/90 days. |

## Gaps to Address (need live verification during phase research)

- Current YouTube synthetic-media API field name and whether generic TTS narration requires disclosure.
- TikTok Content Posting API: current audit requirements, whether personal-use apps can pass, and the AIGC field name.
- Whether Instagram publishing to your own account works in app development mode without App Review, and current Reels spec limits.
- Whether edge-tts currently emits WordBoundary events and how GitHub runner IPs are treated.
- Whether bot or `GITHUB_TOKEN` commits reset the 60-day inactivity timer.
- Current Remotion Linux/CI guidance (Chrome Headless Shell, flags, recommended concurrency).

## Sources

- PROJECT.md (/Applications/MAMP/htdocs/psychology-explained/.planning/PROJECT.md): project context and prior informal research (2026-11-30)
- YouTube Data API `videos.insert` and compliance audit: https://developers.google.com/youtube/v3/guides/uploading_a_video and https://developers.google.com/youtube/v3/guides/auditing_your_api_usage (not re-fetched this session; MEDIUM)
- Google OAuth refresh token expiry (Testing status 7 days): https://developers.google.com/identity/protocols/oauth2#expiration (MEDIUM-HIGH; not re-fetched)
- GitHub Actions schedule event behavior (60-day disable, delays): https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#schedule (not re-fetched; MEDIUM-HIGH)
- TikTok Content Posting API: https://developers.tiktok.com/doc/content-posting-api-get-started (not re-fetched; MEDIUM)
- Instagram Content Publishing: https://developers.facebook.com/docs/instagram-platform/content-publishing (not re-fetched; MEDIUM)
- Remotion docs (Linux dependencies, fonts, `delayRender`, concurrency): https://www.remotion.dev/docs/ (not re-fetched; MEDIUM)
- edge-tts repository and release notes: https://github.com/rany2/edge-tts (not re-fetched; MEDIUM-LOW)
- YouTube altered/synthetic content disclosure help: https://support.google.com/youtube/answer/14328491 (not re-fetched; MEDIUM)
