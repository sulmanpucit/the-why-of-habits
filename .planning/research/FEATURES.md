> **Scope note (2026-12-01):** v1 is YouTube Shorts only. Instagram/TikTok material below is historical research kept for a possible v2 (see PROJECT.md).

# Feature Landscape

**Domain:** Automated faceless psychology-explainer shorts pipeline (YouTube Shorts / Reels / TikTok)
**Researched:** 2026-11-30
**Overall confidence:** MEDIUM. The YouTube policy framing is verified across multiple outlets (July 2025 coverage). The content-retention patterns come from general knowledge of the niche and are LOW to MEDIUM confidence. They are hypotheses to test, not measured facts. YouTube has never published an exhaustive definition of "mass-produced", so the anti-template features are risk mitigation, not guaranteed compliance.

## Policy Frame (drives anti-features)

- On 2025-07-15 YouTube renamed "repetitious content" to "inauthentic content" in the YPP policy. It is framed as a clarification of an existing rule, not a new one.
- YouTube's own examples: narrated stories with only superficial differences between videos, and slideshows that all share the same narration.
- AI use is allowed. Originality and added value are the test. Enforcement is at channel level, and flagged channels can be removed from YPP.
- Implication: a fixed template with swapped text is the exact failure mode. Variation must be structural (scene composition, pacing, narrative shape), not cosmetic (color swap).
- Sources: [Search Engine Journal](https://www.searchenginejournal.com/youtube-targets-mass-produced-content-in-monetization-update/550337/), [TechCrunch](https://techcrunch.com/2025/07/09/youtube-prepares-crackdown-on-mass-produced-and-repetitive-videos-as-concern-over-ai-slop-grows), [Plagiarism Today](https://www.plagiarismtoday.com/2025/07/08/youtube-targets-inauthentic-content/).

## Table Stakes

### Pipeline

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Topic backlog with status (queued/used/rejected) | Hands-off daily cadence needs a deterministic next topic | Low | Persist as a JSON/YAML file in the repo. Seed 60+ topics so the pipeline never starves. |
| Topic dedupe (exact and semantic) | A repeated topic is a direct inauthentic and repetition signal | Med | Normalize slug plus a "concept used" check (e.g. same bias or effect under two habit framings). An LLM similarity check against past titles is enough. |
| Backlog replenishment | A fixed list runs out in about 2 months | Med | A weekly job asks Haiku to propose new habit topics, deduped against history. |
| Structured script generation (hook, habit, concept, payoff) | Core product | Low | Output JSON with scenes and a narration text per scene, so the renderer and the fact-checker share one schema. |
| Two script lengths (~45s, 61-75s) | Required by Shorts/Reels vs TikTok Creator Rewards | Med | Do not pad the short version. Generate the long cut with extra depth (a second study, a counterpoint), not filler. |
| Fact-check pass with named source requirement | Core value. Pop-psych myths are common in the niche. | Med-High | A separate Haiku call acts as an adversarial reviewer. Each claim maps to a named concept, author or year. Reject or rewrite on failure. Haiku cannot browse, so it relies on model memory and can hallucinate citations. See Pitfalls. |
| TTS voiceover with word timings | Captions need word-level sync | Low-Med | edge-tts yields word boundaries. Normalize pronunciation of study and author names. |
| Burned-in word-highlight captions | Most Shorts are watched muted or with sound off. This is the niche default. | Low-Med | Remotion-native. Keep safe-zone margins clear of the platform UI (bottom ~20%, right rail). |
| 9:16 1080x1920 render, h264, under platform limits | Platform requirement | Low | Verify file size and duration limits per platform API. |
| Metadata generation per platform | Needed for every upload | Low | Title (under 100 chars), description with a source list, and 3-5 hashtags. #Shorts is no longer needed. |
| YouTube Shorts auto-publish | Primary monetization platform | Med | OAuth refresh token in secrets. Unverified API projects upload as private until a Google audit, so schedule the audit early. |
| Instagram Reels auto-publish | Stated scope | Med-High | Graph API container, poll, publish. Needs a public video URL, so use a temporary hosted file such as GitHub release or Pages. Long-lived token refresh every 60 days. |
| TikTok publish path | Stated scope | High | The Content Posting API forces private posts until audit. Plan the fallback (see Differentiators/Deferred). |
| Daily scheduler (GitHub Actions cron) | Hands-off requirement | Low-Med | Cron drift of 5-30 min is normal, and scheduled workflows are disabled after 60 days of repo inactivity. Run state commits keep the repo active. |
| Run state persisted (published ledger, per-platform IDs) | Idempotency and no double-posting | Med | A per-platform record means a retry after a partial failure only re-posts the missing platforms. |
| Failure gating (never publish a broken or partial render) | Core value | Med | Validate the render (duration, audio present, caption count, resolution) before upload. |
| Failure alerts (GitHub issue or email) | Silent failure on a hands-off system is fatal | Low | Open a GitHub issue with a log link. Dedupe so repeated failures update one issue. |
| Secrets handling and token-expiry detection | OAuth tokens expire | Low-Med | Alert before expiry, not after. |

### Content (retention)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Hook in the first 1-2s (curiosity gap tied to a relatable habit) | Swipe-away happens in the first seconds | Low-Med | Visible text and voice at frame 0. No logo intro or silent lead-in. |
| Relatable everyday-habit framing | This is the niche formula ("why do people...") | Low | The topic engine enforces it. |
| Named concept or study in the explanation | Credibility, and what separates this from pop-psych slop | Low-Med | Tied to the fact-check pass. |
| Fast pacing with a visual change every ~2-3s | Retention norm for the format | Med | Scene length is driven by the narration timings. |
| Clean payoff and a short ending | Completion rate and replays drive distribution | Low | Do not spend the last seconds on a CTA. |
| Sources in the description | Cheap trust signal and a reviewer-visible originality signal | Low | Generated from the fact-check output. |

## Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Structural anti-template variation engine | The main defense against the inauthentic-content policy. Hooks, scene graph, layout, pacing and narrative shape vary per video. | High | Varying only colors is not enough. Build a library of 8-15 scene components and 5-8 narrative archetypes (myth-bust, "it's not what you think", two-explanations, mini-experiment, everyday-scenario walkthrough). Select with seeded randomness and a recent-history constraint, e.g. no archetype or layout combination in the last N videos. |
| Hook pattern library with rotation | Prevents repetitive openers, and makes hook A/B insight possible later | Med | Patterns: contradiction ("You think X, but..."), question, "Nobody tells you...", scenario, number. Log which pattern was used. |
| Loopable endings | Replays boost short-form distribution | Med | The last line flows grammatically into the first. This is an optional archetype, used on some videos only, so it does not become another template. |
| On-screen citation chip (author, year, journal) | Visible credibility and a differentiator vs. myth-heavy channels | Low-Med | A small lower-third that appears when the study is named. Fact-check output feeds it. |
| "Evidence strength" honesty framing | Signals editorial integrity: "one study", "replicated", "debated" | Med | Haiku assigns a label that the fact-checker must justify. Helps with non-clean topics like the chair example, where it is norm/etiquette and not a single study. |
| Series formats (e.g. "Habits at work", "Body language") | Encourages binge and subscribe behavior, and gives the channel identity | Med | A tag on a topic. The same visual identity is acceptable, but narrative content must differ. |
| Distinct brand identity (palette, mascot or icon set, sound design) | Brand consistency is OK and expected. It must not be mistaken for a template. | Med | Brand lives in the type, palette and sound. Composition and story vary. |
| Light music or SFX bed with ducking | Raises perceived production value for TTS-only audio | Low-Med | Only royalty-free or self-generated audio. A copyright claim would break the unattended run. |
| Synthetic-content disclosure toggle set correctly per platform | Compliance and trust | Low | YouTube's altered/synthetic setting in the API (`containsSyntheticMedia`) and TikTok's AI-generated content label. A synthetic voice alone may not require it under YouTube's rules, but set it on a conservative policy. Verify current rules in the platform phase. |
| Per-platform title/description/hashtag tuning | Small lift | Low | Part of metadata generation. |
| Optional review gate switch (off by default) | Safety valve if a platform flags the channel | Low-Med | Implement as a workflow input or a repo variable, with a "pending approval" state. |
| Self-QA render checks (caption overflow, readable contrast, audio loudness around -14 LUFS) | Prevents embarrassing unattended output | Med | Automated, with no human in the loop. |
| Quality-score gate (LLM rubric on hook strength, originality vs. recent scripts) | Rejects scripts that read like recent ones | Med | Compare against the last 20-30 scripts by embedding or LLM judgment. |
| Lightweight performance log (views per hook pattern, via API pull) | Feedback loop without building a dashboard | Med | Defer. A CSV in the repo is enough. |

## Anti-Features

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| One fixed layout/script skeleton with only text and colors swapped | This is exactly the "superficial differences" pattern YouTube cites. Channel-level demonetization risk. | Structural variation engine, archetype rotation, history constraint. |
| Multiple posts per day, or bulk backfill uploads | Content-farm signal, and it conflicts with the 1/day constraint | One topic per day. The two cuts publish to different platforms, not as repeated uploads on the same platform. |
| Posting the same video, same caption and same metadata everywhere | Cross-posting duplicates are down-ranked, and TikTok/IG de-prioritize watermarked reposts | Per-platform cuts and metadata. Never carry over another platform's watermark. |
| Uploading both cuts to YouTube | Two near-duplicates of one topic is the repetition signal | YouTube gets the ~45s Short only. The 61-75s cut goes to TikTok. |
| Unverified "facts" that sound plausible (viral myths such as "we only use 10% of our brain") | Credibility loss, and it harms the "accurate" core value | Fact-check gate with a reject list and an evidence-strength label. |
| Invented or unverifiable citations | A fabricated study name is worse than no citation | Cite only what the fact-checker can name with confidence. Otherwise use a softer claim with no citation. Do not show a citation chip unless it passed. |
| Stock footage, AI-generated imagery, or third-party clips | Out of scope. Licensing and reused-content risk. | Code-generated motion graphics only. |
| Medical or diagnostic claims ("this means you have anxiety/ADHD/narcissism") | Harmful, and brings policy and trust risk | Explain behavior and concepts. No diagnosing, no therapy advice. Add a prompt guardrail and an LLM check. |
| Clickbait that the video does not pay off | Harms retention and the channel's standing | The fact-checker also verifies that the hook's promise is delivered. |
| Fake engagement (comment bots, sub-for-sub, auto-reply spam) | ToS violation and a ban risk | Do not build. |
| Auto-comment/engagement bots | Spam signal across all three platforms | Manual later if wanted. |
| Cloning a specific creator's scripts or style, or scraping and rephrasing their videos | Reused-content policy | Original topics from the backlog, with scripts written from the named research. |
| Analytics dashboard, sponsorship tooling | Out of scope (PROJECT.md) | A CSV log only, if anything. |
| Long-form generator, multi-language, Facebook Reels | Out of scope | Revisit after traction. |
| Paid TTS/video-gen dependencies | Budget constraint | edge-tts. Keep the TTS layer abstract so it can be swapped later. |
| Hard-coded dependence on one TTS voice for the whole channel with a robotic tone | Listener fatigue. This is a known signal for "AI slop" perception. | Choose a natural neural voice, tune rate and pitch lightly, and add pauses at the SSML level. Consider 2 rotating voices only if brand fit allows. |
| Silent auto-retry loops that burn Actions minutes | Free-tier risk | Bounded retries, then alert. |

## Feature Dependencies

```
Topic backlog --> Topic dedupe --> Script generation (needs topic + history)
Backlog replenishment --> Topic dedupe
Script generation --> Fact-check --> (reject/rewrite loop back to Script)
Fact-check --> On-screen citation chip, description sources, evidence-strength label
Variation engine (archetype, hook pattern, layout seed) --> Script generation AND Renderer
Script (two lengths) --> TTS with word timings --> Captions --> Remotion render (2 cuts)
Render --> Render QA gate --> Publish
Metadata generation --> Publish (per platform)
Run-state ledger --> Idempotent per-platform publish --> Failure alerts
YouTube audit / Meta app / TikTok audit (calendar-time, not code) --> Public publish on each platform
Review gate --> Publish (a pause point sits before it)
Disclosure labels --> Publish (set in the API payload)
Hook pattern log --> (later) performance feedback
```

Critical non-code dependency: YouTube API verification, TikTok audit and the Meta app review take calendar time. Start them in the first phase, in parallel with the build.

## MVP Recommendation

Prioritize:
1. Topic backlog and dedupe, structured script, fact-check gate, TTS with word timings, one captioned Remotion render, and a render QA gate. This is the vertical slice that proves quality.
2. Run ledger, failure gating and alerts, and the GitHub Actions cron, wired end to end with YouTube Shorts (private first, then public after the audit).
3. The variation engine with at least 4 archetypes, 6 scene components and a hook-pattern library, before the volume of videos grows. The first 20-30 videos set the channel's pattern, so retrofitting is costly.
4. Metadata, citation chip and disclosure labels.
5. Instagram Reels publish, then TikTok (with the long cut).

Defer:
- Backlog auto-replenishment: seed the list manually at first.
- Performance logging and the hook A/B loop: wait for traction.
- Music bed: low value until the core works. Be careful with licensing.
- TikTok direct API: if the audit is blocked, use a fallback (manual upload of the rendered file, or a draft-to-inbox flow). That is a decision for that phase.

## Sources

- YouTube inauthentic-content update coverage: [Search Engine Journal](https://www.searchenginejournal.com/youtube-targets-mass-produced-content-in-monetization-update/550337/), [TechCrunch](https://techcrunch.com/2025/07/09/youtube-prepares-crackdown-on-mass-produced-and-repetitive-videos-as-concern-over-ai-slop-grows), [Plagiarism Today](https://www.plagiarismtoday.com/2025/07/08/youtube-targets-inauthentic-content/), [Social Media Today](https://www.socialmediatoday.com/news/youtube-clarifies-monetization-update-inauthentic-repeated-content/752892/). MEDIUM confidence. I did not read YouTube's help-center text directly.
- Platform constraints (API audits, YPP thresholds, TikTok Creator Rewards): taken from PROJECT.md context. Not re-verified here.
- Hook, pacing, caption and loop patterns, and disclosure-flag names: training-data knowledge, LOW confidence. Verify the disclosure API fields and the current label rules during the publishing phase.
