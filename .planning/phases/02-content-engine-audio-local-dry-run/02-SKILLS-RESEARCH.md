# Phase 2: Agent Skills / Plugins / MCP Research

**Researched:** 2026-12-02
**Scope:** Claude Code skills, plugins and MCP servers that would help build Phase 2: (a) the research-grounded topic backlog, script writing, adversarial fact-check, Crossref/Semantic Scholar citation verification and myth denylist; (b) the 3D clay scene kit on `@remotion/three`; (c) the CC0 lo-fi music pack and ducking; (d) the QA gate (-14 LUFS, contrast, caption overflow).
**Excluded (already installed):** hyperframes*, motion-graphics, media-use, faceless-explainer, firecrawl, anthropic-skills:deep-research, superpowers, impeccable, dataviz, claude-api, gsd-*. Also already installed and relevant: `context7` (live r3f/three/Remotion docs), `chrome-devtools-mcp`, `playwright`.
**Nothing was installed.** All metadata (stars, last push, licence) was read from the GitHub API on 2026-12-02.

## TL;DR: install list (4)

| # | What | Why it matters for us | Command |
|---|------|-----------------------|---------|
| 1 | **Remotion official Claude Code plugin** (`remotion@remotion`) | First-party rules for `@remotion/three` (ThreeCanvas, no `useFrame`, `<Sequence layout="none">`), audio/volume ducking, captions, calculateMetadata, ffmpeg. Plugin manifest is currently **version 4.0.548**, the same as our pin | `claude plugin marketplace add remotion-dev/claude-code-plugin && claude plugin install remotion@remotion` |
| 2 | **K-Dense `paper-lookup`** skill | One skill covering Crossref, Semantic Scholar, OpenAlex, PubMed/PMC, Europe PMC, OpenCitations and Unpaywall, with documented endpoints and the ways each one quietly fails while returning HTTP 200. That is what our citation verifier must handle. Scripts use only the Python stdlib and need no keys | `npx skills add K-Dense-AI/scientific-agent-skills --skill paper-lookup -a claude-code` |
| 3 | **K-Dense `scientific-critical-thinking`** skill | Instructions only (no scripts, no network). It covers GRADE/Cochrane evidence grading, confounders, and keeping causal and correlational claims apart. It is the right reference when writing the adversarial fact-check prompt and the "evidence strength" field for backlog topics | `npx skills add K-Dense-AI/scientific-agent-skills --skill scientific-critical-thinking -a claude-code` |
| 4 | **CloudAI-X `threejs-materials` + `threejs-lighting`** (only these two) | They help with the clay look (MeshStandard/Physical roughness, toon, sheen, soft key/fill/rim lighting, shadows). MIT, about 4.7k stars, active. **Do not install the `threejs-animation` or `threejs-react-three-fiber` skills from this repo** (they use `useFrame`/clock, which Remotion forbids) | `npx skills add CloudAI-X/threejs-skills --skill threejs-materials --skill threejs-lighting -a claude-code` |

Notes on the commands:
- `gh skill install` is the provenance-recording alternative, but it needs gh 2.90 or later. The local gh is **2.81.0**, so use `npx skills` (vercel-labs/skills, MIT, about 42k stars) or upgrade gh first.
- Check the exact `--skill` repetition syntax with `npx skills add --help` before running. The README shows a single `--skill X -a claude-code`; if repeating the flag fails, run it once per skill.
- Prefer project scope (`.claude/skills/` in this repo) for 2–4 so the skills are versioned with the phase and visible in code review. Read each SKILL.md in the diff before committing.

## Candidates in detail

### A. Remotion / rendering

#### 1. Remotion official agent skills / Claude Code plugin: **INSTALL (as the plugin)**
- **Source:** https://www.remotion.dev/docs/ai/skills, https://www.remotion.dev/docs/agents/claude-code-plugin, https://github.com/remotion-dev/claude-code-plugin (plugin), https://github.com/remotion-dev/skills (skills mirror, generated from the monorepo `packages/skills`)
- **Maintainer:** Official (Remotion). `remotion-dev/skills` has 8.6k stars and was last pushed 2026-12-02. The plugin repo has 118 stars, was last pushed 2026-11-30, and its manifest says `"version": "4.0.548"` and `"license": "MIT"`.
- **What it does:** 14 skills: `remotion-best-practices` (umbrella), `-markup` (rule files including **`3d.md`**, `audio.md`, `audio-visualization.md`, `ffmpeg.md`, `measuring-text.md`, `calculate-metadata.md`, `google-fonts.md`, `multi-scene-video.md`, `motion-blur.md`, `color-correction.md`), `-captions`, `-render`, `-studio`, `-docs`, `-upgrade`, `-license`, `-multimedia`, `-elements`, `-interactivity`, `-maps`, `-saas`, `-create`.
- **Directly relevant rules (verified by reading `3d.md`):** wrap scenes in `<ThreeCanvas width height>`; **`useFrame()` from r3f is forbidden**; every animation must come from `useCurrentFrame()`; `<Sequence layout="none">` inside ThreeCanvas; install with `pnpm exec remotion add @remotion/three`, which keeps the version pinned to the others. `measuring-text.md` covers caption-overflow QA. `audio.md` covers volume callbacks for ducking.
- **Install:** `claude plugin marketplace add remotion-dev/claude-code-plugin` then `claude plugin install remotion@remotion`, then restart. Alternatives: `pnpm exec remotion skills add` (project-level, from inside the Remotion package) or `npx skills add remotion-dev/skills`.
- **Security:** Markdown skills only. The plugin has no hooks or `.mcp.json` (only `plugin.json`, `marketplace.json` and `skills/`). `remotion-docs` fetches remotion.dev. The upstream skills repo includes some `.mjs`/`.ts` helper scripts for maps (CesiumJS), which we will not use.
- **Pin caveats:**
  - The skills follow Remotion `main`. `audio.md` now recommends `<Audio>` from **`@remotion/media`** (the newer media package) rather than `remotion`'s `<Audio>`. If we adopt it, add `@remotion/media@4.0.548` exactly; do not let the skill pull a newer version.
  - **Do not run `/remotion-upgrade`** without a deliberate decision, because it bumps every `@remotion/*` package.
  - The plugin can auto-update past 4.0.548. Reread `3d.md`/`audio.md` after updates.
- **Conflict to know about:** the installed `hyperframes` skill calls itself the "mandatory entry point" for any video request and defaults to HyperFrames unless another framework is named explicitly. Always say "Remotion" in Phase 2 prompts and plans. The Remotion plugin then gives the router a first-party target.

#### 2. Community "remotion-best-practices" copies (skills.sh / marclelamy, jdrhyne, oakoss, davila7 templates): **SKIP**
- These are unofficial snapshots of the official skills, so they go stale. Use the official plugin instead.

### B. Three.js / react-three-fiber (clay scene kit)

#### 3. CloudAI-X/threejs-skills: **INSTALL `threejs-materials` + `threejs-lighting` only**
- **Source:** https://github.com/CloudAI-X/threejs-skills. MIT, about 4,706 stars, last pushed 2026-10-19.
- **What it does:** 13 focused skills (fundamentals, geometry, materials, lighting, textures, shaders, postprocessing, performance, animation, loaders, interaction, asset-pipeline, react-three-fiber). Targets three.js r186.
- **Fit:** Materials and lighting are the two areas where a "clay" look succeeds or fails: high roughness, low metalness, subsurface-ish sheen, soft hemisphere and area lights, contact shadows, and a limited palette per scene. Geometry/shaders are optional extras.
- **Conflict:** the `threejs-react-three-fiber` SKILL.md mentions `useFrame` 14 times, and `threejs-animation` uses clock-driven mixers. Both contradict Remotion's deterministic-render rule, so do not install them. The Remotion `3d.md` rule wins wherever they overlap.
- **Security:** Markdown only, no scripts, no network.
- **Version check:** confirm the `three` version that `@remotion/three@4.0.548` peers with before relying on r186-specific APIs (WebGPU/TSL sections do not apply, because ThreeCanvas uses WebGL).

#### 4. emalorenzo/three-agent-skills (`r3f-best-practices`, `three-best-practices`): **SKIP**
- 80 stars, no licence file, last push 2026-01-28. Its rules focus on interactive/realtime use (useFrame delta time, zustand selectors, r3f-perf), which does not apply to frame-driven rendering.

#### 5. EnzeD/r3f-skills: **SKIP**
- 138 stars, **no licence**, last push 2026-08-31. Covers physics, interaction and loaders, which we do not use. Same useFrame problem.

#### 6. freshtechbro/claudedesignskills (`react-three-fiber`): **SKIP**
- MIT, 1.5k stars, but **last push 2025-11-20 (about a year stale)**. Generic and interactive-oriented.

Note: the already-installed `context7` MCP can pull current pmndrs/react-three-fiber and three.js docs on demand, which covers API lookup without another skill.

### C. Scientific literature, citations, fact-checking

#### 7. K-Dense-AI/scientific-agent-skills, `paper-lookup`: **INSTALL**
- **Source:** https://github.com/K-Dense-AI/scientific-agent-skills/tree/main/skills/paper-lookup. MIT, about 59k stars, last pushed 2026-11-30, with Security Scan and Skill Tests CI badges. Skill v2.4, last reviewed 2026-09-30.
- **What it does:** documented, rate-limited access to 18 scholarly APIs, including **Crossref, Semantic Scholar, OpenAlex, PubMed, PMC, Europe PMC, OpenCitations, Unpaywall**. Each one has a `references/` file listing its quiet-failure hazards. For example, OpenCitations answers an unknown DOI with `[{"count":"0"}]`, and Europe PMC returns `errCode` inside a 200 response. It also tells the agent to treat API responses as untrusted data (prompt-injection guard).
- **Fit:** we are writing our own TypeScript verifier for CI. This skill gives the correct endpoints, the failure modes the verifier must check for, and a way to hand-check backlog seed citations while curating.
- **Security:** bundled Python 3.11+ scripts, stdlib only, run through Bash. They make network calls to the listed APIs. No credentials are required; `S2_API_KEY`, `NCBI_API_KEY` and `OPENALEX_API_KEY` are optional and only raise rate limits.
- **Install:** `npx skills add K-Dense-AI/scientific-agent-skills --skill paper-lookup -a claude-code`. Install only this skill; the full repo has about 170 skills, mostly bio/chem, and would add noise.

#### 8. K-Dense `scientific-critical-thinking`: **INSTALL**
- Same repo, MIT, v1.5 (reviewed 2026-10-01). `allowed-tools: Read Write Edit`, so there are **no scripts and no network use**. Its optional figure feature needs `OPENROUTER_API_KEY`; ignore it.
- **Fit:** an appraisal workflow (separate descriptive, predictive and causal claims; GRADE; risk of bias; replication). This is the material for our adversarial fact-check rubric and the myth denylist criteria. Many pop-psych habit claims are correlational, single-study or failed replications (power posing, ego depletion, the "21 days to form a habit" myth).

#### 9. K-Dense `citation-management`: **MAYBE**
- Same repo, MIT, v2.3. Scripts include `validate_citations.py`, which resolves DOIs against Crossref → DataCite → doi.org and uses `requests`.
- **Why not INSTALL:** it overlaps heavily with paper-lookup and is BibTeX/manuscript-oriented. Its Google Scholar search uses `scholarly` (scraping, fragile, terms-of-service grey area). Read `validate_citations.py` as a reference implementation if useful.

#### 10. K-Dense `literature-review`, `peer-review`, `hypothesis-generation`, `scholar-evaluation`: **SKIP**
- Built for systematic reviews and manuscripts; too heavy for 45-second scripts.

#### 11. openags/paper-search-mcp: **SKIP**
- MIT, about 3.2k stars, last push 2026-10-02. A broad multi-source MCP (Crossref, Semantic Scholar, OpenAlex, PubMed and more).
- **Why not:** it duplicates paper-lookup but as an always-on MCP server (a running uvx process). It also includes **"optional Sci-Hub workflows"**, a legal and reputational risk we should not have anywhere near the project.

#### 12. Semantic Scholar MCP servers (`semantic-scholar-mcp` on PyPI, `s2-mcp-server`, zongmin-yu/semantic-scholar-fastmcp-mcp-server 166 stars, JackKuo666/semanticscholar-MCP-Server, stale since 2025-03): **SKIP**
- Single-source and community-maintained. `semantic-scholar-mcp`'s full-text tool uses PyMuPDF4LLM, which is **AGPL** (its own docs flag a commercial licence requirement). paper-lookup covers S2 plus Crossref.

#### 13. mcp-refchecker (JonasBaath) / markrussinovich/refchecker: **SKIP (reference only)**
- The MCP wrapper has 0 stars, no licence and was last pushed 2026-04. The underlying `refchecker` (MIT, 585 stars, active 2026-12-02) does what our verifier must do: it checks that a cited paper exists and that title, authors, year and venue match, using Semantic Scholar → OpenAlex → fuzzy Crossref. It is worth reading as a design reference for the matching thresholds; it is not something to install.

#### 14. PubMed MCPs (cyanheads/pubmed-mcp-server Apache-2.0 173 stars; andybrandt/mcp-simple-pubmed MIT 172 stars) and Anthropic's claude.ai PubMed connector: **SKIP**
- Psychology literature is mostly outside PubMed (PsycINFO/APA is paywalled). Crossref, OpenAlex and S2 cover it better, and paper-lookup already includes PubMed. `anthropics/life-sciences` (official) contains only clinical, protein and problem-selection plugins, nothing for citations.

#### 15. Generic fact-check skills (jamditis/claude-skills-journalism `fact-check-workflow` MIT 471 stars; daymade/claude-code-skills `fact-checker` MIT 1.5k stars; Jamie-BitFlight `fact-check`; You.com fact-check skill): **SKIP**
- They are built for an interactive agent verifying claims through web search. Our fact-check is a programmatic Haiku pass in CI with structured output, so these skills cannot run there.
- Jamie-BitFlight's skill was flagged "Warn" (medium risk) by the skills.sh security audit for command execution and external downloads. The You.com skill needs You.com's search tools and an API key.
- jamditis's newsroom rating scales are a reasonable read for rubric design, but `scientific-critical-thinking` fits psychology claims better.

### D. Scriptwriting (YouTube Shorts)

#### 16. vyralcontent/content-skills, `viral-youtube-shorts` (+ `viral-hooks`): **MAYBE**
- MIT, 336 stars, last push 2026-06-22, v0.1.0. It is a marketing project (the README links to vyralcontent.com).
- **Content:** a 30–45s script skeleton (hook in the first 3s → escalation → payoff → loop-back), a Shorts anti-patterns reference, and notes on retention, VVSA and monetisation.
- **Caveat:** its benchmark numbers are unsourced. If adopted, use it only as one-off input when drafting our Haiku script prompt and beat schema, not as a runtime dependency. Markdown only, no scripts.

#### 17. AgriciDaniel/claude-youtube (930 stars, MIT, last push 2026-04-10, self-described beta), mohitagw15856 `youtube-script-writer`, wesleysmits `writing-youtube-video-scripts`: **SKIP**
- Long-form oriented, stale, or thin. Nothing beyond what #16 or a careful prompt gives us.

### E. Audio / loudness / QA

#### 18. ffmpeg loudness skills (JosiahSiegel `ffmpeg-audio-processing` MIT 67 stars; benchflow-ai/skillsbench `ffmpeg-audio-processing` Apache-2.0; agentskillexchange `ffmpeg-audio-normalization-pipeline`; AgriciDaniel/claude-video `claude-video-audio` 41 stars, stale since 2026-04): **SKIP**
- All of them describe the same standard two-pass `loudnorm` recipe (I=-14, TP=-1, LRA≈11, measure with `print_format=json`, then a linear second pass). That fits in a few lines of our QA code.
- The Remotion plugin's `ffmpeg.md`/`audio.md` covers ducking through `volume` callbacks.
- The installed `media-use`/`hyperframes-audio` skills cover sourcing and mixing concepts, though they are HyperFrames-oriented.
- Small community repos are a poor security trade for knowledge this standard.

#### 19. Contrast / caption-overflow QA
- **No new skill needed.** The installed `impeccable:audit` covers WCAG contrast. Remotion's `measuring-text.md` (`@remotion/layout-utils` `measureText`/`fitText`) covers caption overflow. Use `@remotion/layout-utils@4.0.548`, pinned exactly.

### F. Music (CC0 lo-fi pack)
- **No skill or MCP found that adds anything beyond `media-use`** (installed). The pack is a one-time manual curation with a `licenses.json` manifest. Automated fetch remains a "do not" per STACK research (Content ID and licence drift).

## Security checklist before installing anything
1. Install at **project scope** and read every SKILL.md plus any `scripts/` in the diff before committing.
2. Do not install entire multi-skill repos (`K-Dense` has about 170 skills; `threejs-skills` has 13). Use `--skill`.
3. No candidate here requires secrets. Do **not** add `S2_API_KEY`/`NCBI_API_KEY` to the global shell environment unless rate limits actually bite. If they do, scope them to the CI job.
4. Prefer the official Remotion plugin over community copies. After every plugin update, check that it still targets 4.0.x and has not started recommending newer package versions.
5. Avoid any MCP that bundles Sci-Hub or AGPL full-text extraction.

## Sources
- Remotion skills docs: https://www.remotion.dev/docs/ai/skills
- Remotion Claude Code plugin: https://www.remotion.dev/docs/agents/claude-code-plugin, https://github.com/remotion-dev/claude-code-plugin
- Remotion skills mirror (`3d.md`, `audio.md`): https://github.com/remotion-dev/skills
- K-Dense scientific skills: https://github.com/K-Dense-AI/scientific-agent-skills
- CloudAI-X three.js skills: https://github.com/CloudAI-X/threejs-skills
- vercel-labs skills CLI: https://github.com/vercel-labs/skills
- three-agent-skills: https://skills.sh/emalorenzo/three-agent-skills/r3f-best-practices
- r3f-skills: https://claudeskills.info/skills/enzed/r3f-skills/r3f-fundamentals/
- claudedesignskills: https://claudeskills.info/skills/freshtechbro/claudedesignskills/react-three-fiber/
- paper-search-mcp: https://github.com/openags/paper-search-mcp
- semantic-scholar-mcp: https://pypi.org/project/semantic-scholar-mcp/
- mcp-refchecker: https://mcpservers.org/servers/jonasbaath/mcp-refchecker
- refchecker: https://github.com/markrussinovich/refchecker
- Fact-check skills: https://skills.sh/jamie-bitflight/claude_skills/fact-check/security/agent-trust-hub, https://jamditis.github.io/claude-skills-journalism/fact-check-workflow, https://you.com/docs/examples/fact-check
- Shorts skills: https://mcpservers.org/agent-skills/vyralcontent/viral-youtube-shorts, https://awesome.ecosyste.ms/projects/github.com%2Fagricidaniel%2Fclaude-youtube
- Audio skills: https://skills.sh/agentskillexchange/skills/ffmpeg-audio-normalization-pipeline, https://tessl.io/registry/skills/github/benchflow-ai/skillsbench/ffmpeg-audio-processing
