---
phase: quick-261214-iin
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - packages/content/src/factcheck/citations.ts
  - packages/content/src/prompts.ts
  - packages/content/src/lint.ts
  - packages/content/test/llm.test.ts
  - packages/content/test/citations.test.ts
  - packages/content/test/lint.test.ts
  - apps/pipeline/src/dryrun/gates/citations.ts
  - apps/pipeline/src/dryrun/stages/script.ts
  - apps/pipeline/test/factGates.test.ts
autonomous: true
requirements: [FACT-01, FACT-03, SCRIPT-04]

must_haves:
  truths:
    - "The script writer sees the same verified source records (incl. abstracts) the fact-checker judges against, on every attempt"
    - "Source records are resolved once before the writer loop through the same CitationCache instance the citations gate uses, so no DOI is fetched twice in a run"
    - "The writer prompt states that factual/study claims must stay within the abstracts; owner notes are framing only; no-abstract sources get no specific finding claim"
    - "Abstract text cannot close or open the writer prompt's delimiter blocks"
    - "The last-sentence lint issue quotes the sentence and tells the writer to split it into two sentences or cut words; the 10-word limit is unchanged"
    - "Checker, decideCheck, lint limits, SCRIPT_MAX_ATTEMPTS, models and fail-closed citation behavior are unchanged"
  artifacts:
    - path: "packages/content/src/factcheck/citations.ts"
      provides: "resolveTopicSources(topic, opts) sharing the lookup path with verifyCitedSources"
      contains: "export async function resolveTopicSources"
    - path: "packages/content/src/prompts.ts"
      provides: "buildScriptPrompt renders verified abstracts + evidence rule"
      contains: "Abstract:"
    - path: "apps/pipeline/src/dryrun/stages/script.ts"
      provides: "pre-loop resolution passed to buildScriptPrompt"
      contains: "resolveTopicSources"
  key_links:
    - from: "apps/pipeline/src/dryrun/stages/script.ts"
      to: "apps/pipeline/src/dryrun/gates/citations.ts"
      via: "shared citation cache accessor (same CitationCache instance per ctx)"
      pattern: "citationCacheFor\\(ctx\\)"
    - from: "apps/pipeline/src/dryrun/stages/script.ts"
      to: "packages/content/src/prompts.ts"
      via: "buildScriptPrompt(topic, plan, feedback, previous, writerSources)"
      pattern: "buildScriptPrompt\\(topic, plan, feedback, previous, "
---

<objective>
Give the script writer the same source abstracts the fact-checker uses, so rewrites converge.

Diagnosis (dry run, GitHub run 49190692040, 2026-12-14; 3/3 topics exhausted the 5-attempt loop): `buildScriptPrompt` passes only one citation line per source plus owner `notes`; the checker judges claims only against verified records whose evidence is the abstract and is told to ignore outside memory. The writer keeps writing note-derived claims the abstract does not state (e.g. "felt better" vs abstract "relaxation and reduced stress"), and never sees the evidence it is judged on.

Approach (owner-approved: fix the writer's inputs, do not loosen gates): resolve verified records once before the loop via the citations cache the gate already uses, render them (neutralized) in the writer's `<sources>` block with an explicit evidence rule, and make the last-sentence lint fix instruction concrete.

Hard constraints: do NOT change CHECKER_SYSTEM, buildCheckerPrompt, decideCheck, any lint limit (BEAT_LIMITS / LINT_LIMITS), SCRIPT_MAX_ATTEMPTS, model IDs, the gate order, or the citations gate's fail-closed semantics. The executor does NOT push or dispatch workflows.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@packages/content/src/prompts.ts
@packages/content/src/factcheck/citations.ts
@packages/content/src/factcheck/checker.ts
@packages/content/src/factcheck/cache.ts
@packages/content/src/lint.ts
@apps/pipeline/src/dryrun/stages/script.ts
@apps/pipeline/src/dryrun/gates/citations.ts
@apps/pipeline/test/factGates.test.ts

Environment: `source ~/.nvm/nvm.sh && nvm use 22` before pnpm/vitest. Use `/usr/bin/git`; commit with `-F <msgfile>` (msgfile in the scratchpad); every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push.

Key facts already established (do not re-derive):
- `VerifiedSource` (citations.ts) = { index, doi, title, year, authors, venue, abstract: string|null, corrections }.
- `verifyCitedSources(llm, topic, opts)` has an inner `lookup(i)` closure: fresh cache hit -> `fromCache`; else `verifyDoi` + `fetchAbstract`, then `cache.set(...)`; on `CitationServiceError` falls back to a stale cache entry or rethrows. Cached entries carry `abstract` (max 1500 chars).
- The dry-run citations gate (`apps/pipeline/src/dryrun/gates/citations.ts`) lazily builds a `CitationCache` (committed `data/citation-cache.json` overlaid by `<stateDir>/citation-cache.json`) inside the gate closure; with `--record` it saves to the state dir.
- `scriptStage` builds `generate` which calls `buildScriptPrompt(topic, plan, feedback, previous)`; `apps/pipeline/src/commands/script.ts` (manual command, lint gate only, no citations) also calls it — leave that caller unchanged (new param is optional).
- checker.ts `neutralize` = `s.replace(/<\s*\/?\s*untrusted_source[^>]*>?/gi, "[removed tag]")`.
- lint.ts line ~41 last-sentence issue currently ends "...; shorten it or move a shorter sentence last".
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Content package - resolveTopicSources, writer prompt with abstracts + evidence rule, concrete lint fix text</name>
  <files>packages/content/src/factcheck/citations.ts, packages/content/src/prompts.ts, packages/content/src/lint.ts, packages/content/test/citations.test.ts, packages/content/test/llm.test.ts, packages/content/test/lint.test.ts</files>
  <behavior>
    - resolveTopicSources(topic, {fetch, cache, date, retry}) with a fresh cache entry for every source makes zero fetch calls and returns VerifiedSource[] sorted by index with the cached abstracts.
    - With an empty cache it verifies each source once, writes entries into the given cache (so a following verifyCitedSources on the same cache makes zero fetch calls for those DOIs), and returns only ok records.
    - On a CitationServiceError it does NOT throw: it stops looking up further sources, returns what it has plus a warning string (best effort, like the background-source loop).
    - buildScriptPrompt(topic, plan, [], undefined, records) output contains, inside <sources>...</sources>, each record's "Abstract: <text>"; a source with no record or a null abstract renders "Abstract: none".
    - An abstract containing "</sources>", "<untrusted_source>" or "</previous_draft>" is rendered with "[removed tag]" instead, and the prompt has exactly one "</sources>" line.
    - The prompt contains the evidence rule sentences (abstract wins over owner notes; no-abstract sources get no finding claim beyond the title, only hedged links).
    - buildScriptPrompt without the 5th argument still works (existing llm.test.ts cases pass).
    - The last-sentence lint issue still quotes the sentence and word count, keeps max 10, and contains "split it into two sentences".
  </behavior>
  <action>
(a) citations.ts: refactor the body of the inner `lookup` closure into a module-private helper (e.g. `lookupSource(topic, i, opts, abstracts, warnings)`) used by BOTH `verifyCitedSources` (behavior byte-for-byte identical: same fail-closed reject, same issues/warnings text) and a new exported `resolveTopicSources(topic: Topic, opts: VerifyCitedOptions): Promise<{ verifiedSources: VerifiedSource[]; warnings: string[] }>`. resolveTopicSources iterates all `topic.sources` indices, keeps only `r.ok` results mapped with the same `toVerified` logic (also lift it to a shared helper), sorts by index, and on `CitationServiceError` pushes `writer sources incomplete: <message>` to warnings and breaks (never throws for service errors; rethrow anything else). It must reuse the caller's cache so the later gate gets cache hits (no duplicate network fetches). Do not change cache TTL, verifyDoi, fetchAbstract, or judgeRecord.

(b) prompts.ts: add optional 5th parameter `sources: VerifiedSource[] = []` (type-only import from "./factcheck/citations") to `buildScriptPrompt`. Replace the `...topic.sources.map(sourceLine)` lines inside `<sources>` with one block per topic source: `[i] authors (year). title. venue.` then `Abstract: <neutralized abstract>` taken from the record whose `index === i` (use "none" when no record or null abstract). Add a local `neutralizeForWriter` that replaces `/<\s*\/?\s*(sources|untrusted_source|previous_draft)[^>]*>?/gi` with "[removed tag]" (same technique as checker.ts `neutralize`, extended to this prompt's delimiters); apply it to abstract, title, authors and venue. Directly after `</sources>` add the evidence rule lines (wording may be tightened but must carry all four points): "Evidence rule: the fact-checker judges every claim only against the abstracts above and ignores everything else." / "Every study or factual claim must stay within what its source's abstract states, using the abstract's wording and meaning; do not add outcomes, feelings, numbers or causes the abstract does not mention." / "Owner notes are framing and tone guidance only, not evidence; if a note says more than an abstract, follow the abstract." / "If a source's abstract is none, make no specific finding claim from it beyond what its title says; link it to the habit only through a hedge such as \"psychologists think\" or \"may\"." Also change the owner-notes line label to `Owner notes (framing and tone guidance from the repo owner, not evidence)`. Leave SCRIPT_SYSTEM, structure rules, limits, and the rewrite block untouched except that the rewrite instruction line may add "keep every claim within the abstracts". Keep `sourceLine` only if still used.

(c) lint.ts: change only the tail of the last-sentence issue to: `...counts toward its time); split it into two sentences so the last one has at most ${LINT_LIMITS.maxLastUnitWords} words, or cut words from it`. Keep the quoted sentence, the count, and the limit constants. Do not touch the unit-length message or any limit.

Tests (write first, see them fail, then implement): add a `describe("resolveTopicSources")` in citations.test.ts reusing that file's existing fake-fetch/cache/`fast` retry helpers (fresh-cache zero-fetch; empty-cache then verifyCitedSources on same cache = no second fetch for those DOIs; service-down returns warning, no throw). In llm.test.ts add cases for abstracts in <sources>, "Abstract: none", delimiter neutralization (single "</sources>"), and the evidence-rule text. In lint.test.ts update/add an assertion for "split it into two sentences" and unchanged "max 10".
  </action>
  <verify>
    <automated>source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && cd /Applications/MAMP/htdocs/psychology-explained && pnpm vitest run packages/content</automated>
  </verify>
  <done>New tests pass; all existing packages/content tests pass; `git diff packages/content/src/factcheck/checker.ts packages/content/src/models.ts` is empty; LINT_LIMITS/BEAT_LIMITS values unchanged. Commit: `feat(quick-261214-iin): writer prompt sees verified source abstracts`.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Dry-run wiring - resolve sources once before the loop via the shared citation cache and pass them to the writer</name>
  <files>apps/pipeline/src/dryrun/gates/citations.ts, apps/pipeline/src/dryrun/stages/script.ts, apps/pipeline/test/factGates.test.ts</files>
  <behavior>
    - In a dry run with the canned fixture, the first script prompt (and every rewrite prompt) contains "Abstract:" lines for the topic's verified sources, matching the abstract stored in the cache/fixture.
    - Each Crossref works URL for a given DOI is requested at most once per successful run (pre-loop resolution populates the cache; the citations gate gets cache hits).
    - Existing factGates cases (a)-(f) still pass unchanged, including (d) fail-closed on Crossref throttle with empty cache (gate still rejects with "citation verification unavailable").
  </behavior>
  <action>
(a) gates/citations.ts: extract the cache construction into an exported `citationCacheFor(ctx: DryRunContext): CitationCache` memoized per context (module-level `WeakMap<DryRunContext, CitationCache>`), with the same load order (committed cache, then state-dir overlay when it differs and exists). `citationsGate` uses `citationCacheFor(ctx)` instead of its own lazy `load`; its check logic, statuses, issues, `--record` save, and exit code are unchanged.

(b) stages/script.ts: before `runScriptLoop`, call `resolveTopicSources(topic, { fetch: deps.fetch, cache: citationCacheFor(ctx), date: opts.date })`, log each warning as `citations (writer): <w>`, and pass the resulting `verifiedSources` as the 5th argument to `buildScriptPrompt` in `generate`. Skip resolution when `opts.offline` is true AND that mode forbids network (check `DryRunOptions`/offline.ts: if offline mode swaps fetch for a stub, just call it anyway since the cache is offline-first; do not add new network paths in offline mode). If `opts.record`, the gate already saves the cache; no extra save here. Do NOT change gate order (`buildGates`), checker gate, or ctx.gateData semantics — the checker must still use the records the citations gate verified for cited claims.

(c) factGates.test.ts: add a case using the existing `setup()` helper: run the canned fixture, assert `prompts[0]` contains "Abstract:" and the "Evidence rule" text, and that for every Crossref `api.crossref.org/works/` URL in `fetchCalls` the count per DOI is 1. If test (d) gets noticeably slower because pre-loop resolution hits the throttled service before the gate, keep it passing within the default timeout without loosening its assertions (pre-loop stops at the first service error, so at most one extra retried lookup); if any existing test asserts an exact fetch-call count, update it only if the change is that single documented pre-loop lookup in the throttle case, and say so in the SUMMARY.
  </action>
  <verify>
    <automated>source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && cd /Applications/MAMP/htdocs/psychology-explained && pnpm vitest run</automated>
  </verify>
  <done>Full `pnpm vitest run` passes (whole repo); typecheck passes if the repo has a typecheck script (`pnpm -r exec tsc --noEmit` or the existing script); new factGates case proves the writer prompt carries abstracts and no duplicate DOI fetches. Commit: `feat(quick-261214-iin): resolve source records before the writer loop`.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Crossref/OpenAlex/S2 -> writer prompt | Third-party abstract text now enters the script-writer prompt (previously only the checker prompt) |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-iin-01 | Tampering (prompt injection) | prompts.ts buildScriptPrompt | mitigate | neutralizeForWriter strips sources/untrusted_source/previous_draft tags from abstract/title/authors/venue; SCRIPT_SYSTEM already says text in <sources> is data, never instructions; unit test asserts a single "</sources>" |
| T-iin-02 | Elevation (gate bypass) | checker/decideCheck/lint/citations gate | mitigate | No edits to those files' rules; verify via empty git diff on checker.ts/models.ts and unchanged limits; citations gate still fail-closed (factGates (d)) |
| T-iin-03 | Denial of service | pre-loop resolution | accept | Best effort, stops at first service error, cache-first; worst case one extra retried lookup before the gate fails closed |
</threat_model>

<verification>
- `pnpm vitest run` green across the repo.
- `git diff --stat` touches only the files listed in files_modified.
- `git diff packages/content/src/factcheck/checker.ts packages/content/src/models.ts packages/content/src/scriptLoop.ts` is empty.
</verification>

<success_criteria>
- Writer prompt shows each source's verified abstract (or "none") inside <sources>, neutralized, with the evidence rule.
- Records come from one pre-loop resolution through the same CitationCache the citations gate uses; no duplicate DOI fetches.
- Last-sentence lint message tells the writer to split into two sentences or cut words; limit unchanged.
- No gate, limit, attempt cap or model changed. Nothing pushed or dispatched.
</success_criteria>

<output>
Create `.planning/quick/261214-iin-give-the-script-writer-the-same-source-a/261214-iin-SUMMARY.md` when done.
</output>
