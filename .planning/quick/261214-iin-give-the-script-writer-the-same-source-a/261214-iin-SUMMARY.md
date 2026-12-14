# Quick 261214-iin: Writer sees the same source abstracts as the fact-checker

Resolved verified source records (with abstracts) once before the writer loop through the shared CitationCache, rendered them neutralized in the writer's `<sources>` block with an explicit evidence rule, and made the last-sentence lint fix concrete.

## Commits
- ab1f941 feat: writer prompt sees verified source abstracts (citations.ts `resolveTopicSources`, prompts.ts, lint.ts + tests)
- 1073ff3 feat: resolve source records before the writer loop (`citationCacheFor(ctx)`, scriptStage wiring, factGates test)

## Changes
- `lookupSource` and `toVerifiedSource` lifted out of `verifyCitedSources` (behavior identical); new `resolveTopicSources` is best effort and returns a warning instead of throwing on a service outage.
- `buildScriptPrompt` takes an optional 5th `sources` arg; each source renders `Abstract: <text|none>`, delimiter tags (sources, untrusted_source, previous_draft) become `[removed tag]`, evidence rule added after `</sources>`, owner-notes label says framing only.
- Last-sentence lint issue: "split it into two sentences so the last one has at most 10 words, or cut words from it"; limit unchanged.
- `citationCacheFor(ctx)` (WeakMap per context) used by both the citations gate and scriptStage, so no DOI is fetched twice.

## Verification
- Full `pnpm vitest run`: 60 files passed, 2 skipped; 642 tests passed, 23 skipped, 0 failed.
- No diff to checker.ts, models.ts, scriptLoop.ts; no limits, attempt caps or gate order changed. Citations gate remains fail-closed (factGates (d) unchanged and passing).
- No root tsconfig exists, so no separate typecheck was run.

## Deviations
- Test adjustment only: the llm.test "Abstract: none" assertion uses a null-abstract record and the no-records call, because the test topic has a single source.
- Existing fetch-count assertions needed no change.

## Self-Check: PASSED
