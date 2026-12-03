---
phase: 02-content-engine-audio-local-dry-run
plan: 09
subsystem: content fact-check (deterministic), dry-run gates
tags: [fact-check, crossref, openalex, semantic-scholar, denylist, hedging, lint]
requires: ["02-06", "02-07"]
provides:
  - "data/myth-denylist.json (29 entries, 5 debunk-allowed linked to the myth-check topics)"
  - "@pe/content/factcheck/denylist: loadDenylist, DEBUNK_CUES, checkDenylist"
  - "@pe/content/lint: HEDGES, BANNED_PHRASES, PATHOLOGY_PATTERN, lintFact, sourceSurnames, denylistIssue, factLintGate"
  - "@pe/content/factcheck/crossref: getJson, normalizeTitle, titleRatio, judgeRecord, verifyDoi, CitationServiceError"
  - "@pe/content/factcheck/openalex: fetchAbstract; semanticScholar: s2Lookup; cache: CitationCache, isFresh"
  - "@pe/content/factcheck/citations: verifyCitedSources -> {status, issues, warnings, verifiedSources}"
  - "data/citation-cache.json seeded for all 118 backlog DOIs; scripts/seed-citation-cache.ts"
  - "dry-run gates/lint.ts (denylistRejectCheck exported) and gates/citations.ts (stub replaced)"
affects: ["02-12 (LLM checker reuses denylistRejectCheck and reads gateData.verifiedSources)", "02-12 metadata (verifiedSources)", "Phase 3 daily run (cache refresh under --record)"]
tech-stack:
  added: []
  patterns: [deterministic gates before LLM checker, injected fetch only, caller-supplied date for cache TTL, fail closed on unavailable verification]
key-files:
  created:
    - data/myth-denylist.json
    - data/citation-cache.json
    - packages/content/src/factcheck/{denylist,crossref,openalex,semanticScholar,cache,citations}.ts
    - packages/content/test/{denylist,lintFact,citations}.test.ts
    - apps/pipeline/test/factGates.test.ts
    - fixtures/dry-run/llm-script-myth.json
    - fixtures/dry-run/llm-script-medical.json
    - scripts/seed-citation-cache.ts
  modified:
    - packages/content/src/lint.ts
    - apps/pipeline/src/dryrun/gates/lint.ts
    - apps/pipeline/src/dryrun/gates/citations.ts
    - apps/pipeline/src/dryrun/types.ts
key-decisions:
  - "A denylist hit on a debunk-allowed entry is 'allow' only when all hold: entry lists the topic, topic.mythCheck, myth_stance 'debunks', and the same beat has a debunk cue OR poses the myth as a question"
  - "The dry-run lint gate keeps the name 'lint' (so exhaustion reasons start with 'lint'); factLintGate ('lint-fact') is the standalone content-package gate"
  - "Cached results are re-judged against the current topic source (title ratio/year) so an edited backlog entry is not trusted blindly"
  - "Background (uncited) sources are verified best effort; a service outage there only adds a warning and never fails the run"
  - "An S2 record that does not match is reported as not_found (plan rule), Crossref mismatches keep title_mismatch/year_mismatch"
requirements-completed: [FACT-02, FACT-03, FACT-04, SCRIPT-04]
duration: ~45 min (including the live seeding run)
completed: 2026-12-03
---

# Phase 2 Plan 09: Deterministic fact rules Summary

A myth asserted as true now hard-rejects the topic (exit 10) before any voice or render spend, and debunk framing passes only on the five linked myth-check topics. Overclaiming, unhedged weak claims, invented names or years, and clinical labels each force a rewrite. Every cited DOI is verified against Crossref (Semantic Scholar on a 404) from a committed cache that holds all 118 backlog DOIs, and the run fails closed when it can verify nothing.

## Commits
- 04427e8 test(02-09): failing tests for myth denylist and fact lint
- 5cdd50f feat(02-09): myth denylist with debunk mode and deterministic fact lint
- 4b00421 test(02-09): failing tests for Crossref verification, OpenAlex abstracts and the citation cache
- 49c6d98 feat(02-09): Crossref citation verification with OpenAlex abstracts, S2 fallback and seeded cache
- 5e250e0 feat(02-09): wire fact lint and citation gates into the dry run, fail closed

## Verification
- `pnpm vitest run` (whole repo): 33 files, 342 tests pass.
  - `packages/content`: 101 tests, up from 56. `denylist.test.ts` has 13 cases and `lintFact.test.ts` has 17 (30 combined; the plan asked for 14 or more). `citations.test.ts` has 15 (the plan asked for 10 or more).
  - `apps/pipeline/test/factGates.test.ts`: all 6 cases (a) to (f) pass. In case (b), generate is called exactly once and audio is never called.
  - `dryRun.e2e.test.ts` and the plan 02-05 `lint.test.ts` pass unchanged.
- Seeding run (live, 2026-12-03): `pnpm exec tsx scripts/seed-citation-cache.ts --date 2026-12-03`.
  - 118 unique DOIs: **118 ok, 0 title_mismatch, 0 year_mismatch, 0 not_found, 0 retracted, 0 unavailable**. This matches RESEARCH.
  - All 118 resolved via Crossref, so the S2 fallback was never needed.
  - One DOI has corrections: `10.1371/journal.pone.0127779`, with 2 correction notices (warn only).
  - OpenAlex returned an abstract for 99 of the 118.
- Acceptance checks:
  - The denylist has 29 entries. The debunk-allowed topics are contagious-yawning, couples-look-alike, crowds-and-helping, dunbar-150-friends and opposites-attract-myth.
  - The cache check prints `118 118` and exits 0.
  - `grep 429 crossref.ts` shows the explicit throttle branch.
  - `grep -rn "fetch(" packages/content/src/factcheck/` finds no bare global fetch. Every call goes through the injected `fetchFn`.
  - `grep -c STUB gates/citations.ts` prints 0.
- `pnpm run smoke:dry-run`: **PASS: offline dry run**, exit 0.
  - The lint and citation gates cleared offline from the committed cache, with no network calls.
  - The render took 640 s, which includes a one-time Chrome Headless Shell download in this fresh worktree.
  - State files are unchanged.

## Deviations from Plan
1. **[Rule 2 - Correctness] Question-form debunk hooks.** The plan's rule needs a debunk cue in the same beat. Before changing it, I ran the denylist over every backlog topic's title and hook. The hooks of three myth-check topics ("Do opposites really attract?", "Can you really only have 150 friends?" and the couples hook) would hard-reject the topic at beat 0 even with a correct debunk stance, because the debunk lands in the next beat. Since a reject is permanent under `--record`, a sentence that poses the myth as a question now also counts as the cue. It still requires a linked topic, `mythCheck` and `myth_stance: "debunks"`. A dedicated test covers it, and the plan's "no cue" case (a declarative sentence) still rejects.
2. **Extra debunk cues.** I added "isn't true", "doesn't hold up", "say otherwise", "no good evidence" and "contested". "Contested" is the framing the Dunbar notes ask for. Every cue the plan lists is still present.
3. **`isFresh` treats entries checked after the run date as fresh.** This keeps back-dated runs and tests (for example `--date 2026-12-01`) offline. It is committed with Task 3.
4. **Retry options are injectable** (`retry.sleep`, `minDelayMs`) so tests never sleep. The defaults are 2 retries, 500 ms doubling, and Retry-After capped at 10 s. Network errors and 5xx responses are retried like a 429. Any other 4xx goes to the S2 fallback and ends as `not_found`.
5. **The lint gate still emits `care:` from base lint plus pathology `care:` from lintFact.** Identical strings are de-duplicated. The base issue and the pathology issue have different wording, so both can appear.
6. **No new Crossref fixture files.** The retraction, correction and subtitle cases patch the existing 02-01 fixtures in memory inside the tests. This keeps the change inside the plan's file list.

## Deferred Issues
- **`dryRun.e2e.test.ts` case (a) is flaky** (out of scope, file left unchanged). It dynamically imports the whole dry-run graph inside the test, and on this machine that takes about 3.3–3.9 s against vitest's 5 s default timeout.
  - The baseline before this plan's gate changes was already 3.9 s.
  - Under parallel load from the sibling worktrees, it timed out twice (5.1 s and 5.8 s). Three later runs passed, including a full-suite 342/342.
  - Suggested fix (for an owner of that file or the vitest config): set a per-test timeout of about 20 s or raise `testTimeout`.

## Notes for downstream plans
- **02-12 (checker):**
  - Import `denylistRejectCheck` from `apps/pipeline/src/dryrun/gates/lint.ts`.
  - `ctx.gateData.verifiedSources` is `VerifiedSource[]` (`{index, doi, title, year, authors, venue, abstract|null, corrections}`). It holds the cited sources plus the background sources that verified.
  - Abstracts are untrusted plain text capped at 1500 characters. Wrap them in delimited blocks in the checker prompt.
- **Metadata:** use `verifiedSources` filtered to the cited indices for the `Sources:` block.
- **Cache refresh:** cache entries go stale after 30 days. Live runs then re-verify and write `<stateDir>/citation-cache.json`, but only with `--record`. Re-run the seeding script to refresh the committed file; it is resumable per date.

## Known Stubs
None. `gates/citations.ts` is no longer a stub.

## Threat Flags
None beyond the plan's threat model.
- The seeding script and gates read `CROSSREF_MAILTO` and an optional `S2_API_KEY`. The key is sent only as a header and is never logged.
- Cache writes go only to `<stateDir>/citation-cache.json` under `--record`, and loads are zod-validated.

## Self-Check: PASSED
All 5 commits and all created files verified present.
