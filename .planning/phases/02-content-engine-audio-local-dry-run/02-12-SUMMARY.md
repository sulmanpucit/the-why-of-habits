---
phase: 02-content-engine-audio-local-dry-run
plan: 12
subsystem: content fact-check (adversarial LLM), dry-run checker gate, metadata
tags: [fact-check, adversarial-review, sonnet, metadata-sources, fail-closed]
requires: ["02-05", "02-06", "02-09", "02-11"]
provides:
  - "@pe/content/factcheck/checker: CHECKER_SYSTEM, buildCheckerPrompt, runChecker, decideCheck"
  - "dry-run gates/checker.ts (exit 10), with every attempt's report in gateData.checker (CheckerAttempt[]) and factcheck.json"
  - "buildMetadata({ cited, background }) with Further reading fallback (FACT-06); CitableSource type"
  - "stages/metadata.ts selectSources: verified sources cited by checker-supported claims"
  - "artifacts.ts failClosedLine + FAIL_CLOSED_HEADING: FACT-05 alert on stderr and at the top of summary.md"
affects: ["02-14", "Phase 3 publish orchestration (OPS-04 turns the alert line into a GitHub issue)"]
tech-stack:
  added: []
  patterns: [LLM verdict can only tighten, never loosen, deterministic policy; untrusted text in neutralized delimiter blocks; fail closed on unusable LLM output]
key-files:
  created:
    - packages/content/src/factcheck/checker.ts
    - packages/content/test/checker.test.ts
    - packages/content/test/metadataSources.test.ts
    - apps/pipeline/test/factLoop.test.ts
    - fixtures/dry-run/llm-factcheck-rewrite.json
    - fixtures/dry-run/llm-factcheck-reject.json
    - fixtures/dry-run/llm-factcheck-asserts.json
  modified:
    - packages/content/src/metadata.ts
    - apps/pipeline/src/dryrun/gates/checker.ts
    - apps/pipeline/src/dryrun/stages/metadata.ts
    - apps/pipeline/src/dryrun/artifacts.ts
    - apps/pipeline/test/gates.test.ts
    - .planning/REQUIREMENTS.md
    - .planning/PROJECT.md
    - CLAUDE.md
key-decisions:
  - "Hard rejects from the checker: myth_stance asserts, any denylist reject hit, a denylist allow hit without a checker 'debunks', a myth-check debunk script the checker does not read as a debunk, any fabricated_source issue, and a reject verdict naming a myth or medical issue. Every other reject verdict is downgraded to rewrite"
  - "A declared claim with no checker entry is a rewrite ('was not reviewed against the sources'), so the checker cannot pass a claim by omitting it"
  - "A refusal or truncated checker reply (LlmUnusableError) is a rewrite, never a pass; repeated failures exhaust with exit 10"
  - "The fail-closed alert fires for every final exit 10 (lint, citations or checker), not only checker failures"
  - "Metadata cites the verified sources of checker-supported claims in claim order; background reading only when nothing is cited"
requirements-completed: [FACT-01, FACT-02, FACT-04, FACT-05, FACT-06, SCRIPT-03, SCRIPT-04]
duration: ~25 min (plus the offline smoke render)
completed: 2026-12-03
---

# Phase 2 Plan 12: Adversarial Sonnet fact-checker Summary

The dry run now ends its script loop with an independent review by claude-sonnet-5-5. The Haiku writer never checks its own work. The reviewer sees every beat and declared claim, and it sees the sources Crossref verified in this run inside neutralized `<untrusted_source>` blocks. It returns a verdict, a myth stance, a hook check and a justified evidence label per claim. `decideCheck` then applies policy deterministically: an asserted or undebunked myth, a fabricated source or an honored medical reject fails closed; unsupported, unreviewed or overstated claims, an unpaid hook and care issues trigger a rewrite. Every exit-10 run prints `FACT-CHECK FAILED CLOSED: ...` to stderr and at the top of summary.md. metadata.json lists only verified sources.

## Commits
- 162244c test(02-12): add failing tests for the adversarial checker
- fa62125 feat(02-12): adversarial Sonnet checker with deterministic decision rules
- c73e4d0 test(02-12): add failing tests for verified-source metadata (FACT-06)
- 6833358 feat(02-12): FACT-06 metadata from verified sources only
- 6c0a636 feat(02-12): wire the checker gate with fail-closed alerting
- 43bc165 fix(02-12): no doubled period after Crossref titles in the description

## Verification
- `pnpm vitest run` (whole repo): **41 files, 421 tests pass**.
  - `packages/content/test/checker.test.ts`: 21 cases (the plan asked for 12 or more).
  - `packages/content/test/metadataSources.test.ts`: 9 cases (6 or more asked), and the 02-05 `metadata.test.ts` passes unchanged.
  - `apps/pipeline/test/factLoop.test.ts`: all 6 cases (a) to (f) pass.
    - (a) The factcheck request used `claude-sonnet-5-5` and the script request used `claude-haiku-5-5`. The description contains the Cialdini DOI and not the DOI deliberately marked unverified in the test cache.
    - (b) Rewrite then pass gives exit 0 with 2 attempts, and the second script prompt carries `checker:` feedback.
    - (c) Always-rewrite gives exit 10 after 3 attempts with cleared false. stderr and the first lines of summary.md show the alert, and there is no narration.mp3 and no audio call.
    - (d) An asserted myth exits 10 after 1 attempt.
    - (e) An opposites-attract debunk passes when the checker says "debunks", and rejects when it says "none".
    - (f) A blindly passing checker cannot clear `llm-script-myth.json`, because lint rejects it first.
  - **`apps/pipeline/test/variation.e2e.test.ts` (02-11 fake writer): 2/2 pass unchanged** against the merged 02-09 gates and this checker. Its `passVerdict` answers one supported entry per claim, labelled with the script's own evidence, so no fix was needed.
  - `dryRun.e2e.test.ts` (10) and `factGates.test.ts` (6) pass unchanged.
- Greps:
  - `untrusted_source` and `FACTCHECK_MODEL` both match in checker.ts, and `claude-haiku` does not.
  - `Further reading` matches in metadata.ts.
  - `FACT-CHECK FAILED CLOSED` matches in artifacts.ts.
  - `default claude-sonnet-5-5` matches the FACT-01 line, and "adversarial Haiku call" is gone.
  - `claude-sonnet-5-5` appears twice in CLAUDE.md, and `~$0.03/day` matches the PROJECT.md Key Decisions row.
- `grep -c STUB` over gates/ and stages/ totals 1 in this worktree. The one left is `stages/qa.ts`, which belongs to plan 02-10 (running in parallel), so the total reaches 0 once 02-10 merges. checker.ts and metadata.ts both count 0.
- `pnpm run smoke:dry-run`: **PASS: offline dry run** (exit 0, cleared false, 1 attempt).
  - The log shows `checker (claude-sonnet-5-5) attempt 1: verdict pass -> pass`, from the canned `llm-factcheck-pass.json`.
  - metadata.json lists the two verified cited sources, Cialdini et al. (1990) and Keizer et al. (2008), followed by the series line, the disclaimer and the AI line.
  - stageMs: render 1 151 s. That includes a one-time Chrome Headless Shell download in this fresh worktree and parallel 02-10/02-16 load. audio 38 s, metadata 26 ms.

## Deviations from Plan
1. **[Rule 1 - Bug] `authorPart` turned a single "Family, Given" author into "et al."** The backlog stores authors as `Family, Given; Family, Given`, so a lone author such as "Volker, Beate" became "Volker et al.". It now counts authors by `;` and treats a lone two-part comma string as one author. The comma-separated-surnames format from 02-05 ("Keizer, Lindenberg, Steg") still yields "et al.". Fixed in 6833358.
2. **[Rule 2 - Correctness] Extra checker rules beyond the behavior list.**
   - A declared claim the checker does not review causes a rewrite.
   - A denylist reject hit rejects again (defense in depth, since lint already rejects it).
   - A myth-check debunk script that the checker does not read as a debunk rejects, even without a denylist hit. This is the must-have wording for D-15.
   - A non-pass verdict with no actionable issue still causes a rewrite, so nothing fails open.
   - An unusable checker reply (refusal or max_tokens) causes a rewrite instead of crashing with exit 1, so the loop fails closed with exit 10 and the alert.
3. **[Rule 2 - Security] Delimiter neutralization.** Any `<untrusted_source>` or `</untrusted_source>` tag inside a title, venue or abstract is replaced, so fetched text cannot close its block (T-02-12-1). A test covers it.
4. **[Rule 3 - Blocking] `apps/pipeline/test/gates.test.ts`** (not in the plan's file list). The case "every non-lint gate passes the fixture script" used a context whose LLM throws. The real checker now calls the LLM, so that one case answers with `llm-factcheck-pass.json`. The assertion itself is unchanged.
5. **[Rule 1 - Bug] Doubled period after a title.** The smoke metadata printed "...in public places.. Journal" because the Crossref title ends with a period. Trailing periods are now trimmed, and a test covers it (43bc165).
6. **Year null.** `VerifiedSource.year` can be null, so the citation prints `(n.d.)` in that case. The old `sources` argument still works and maps to `cited`, which keeps `commands/script.ts` and the 02-05 tests unchanged.
7. **Alert scope.** The alert is written for every final exit 10, including lint and citation failures, because all of them are fact-check fail-closed outcomes. It appears in stderr output of the existing 02-06/02-09 tests, which is expected.
8. **gateData.checker shape.** It is a `CheckerAttempt[]` (`attempt, model, report, status, issues`), not a single `{ attempt, report }`. The array is what the plan asks factcheck.json to keep, and the metadata stage picks the entry for the final attempt.

## Known Stubs
None in this plan's files. `stages/qa.ts` remains owned by 02-10.

## Threat Flags
None beyond the plan's threat model.
- T-02-12-1: delimited, neutralized source blocks; schema-constrained output; deterministic overrides.
- T-02-12-2: Haiku writer vs Sonnet checker, plus regression (f).
- T-02-12-3: exit 10, cleared false, no TTS, alert line.
- T-02-12-4: one call per attempt, at most 3 attempts, FACTCHECK_MAX_TOKENS.
- T-02-12-5: FACT-06 verified-only citations.

No live Anthropic call was made, and no secret was read or printed.

## TDD Gate Compliance
The RED commits 162244c and c73e4d0 come before the GREEN commits fa62125 and 6833358. Task 3 (type auto) has a single feat commit.

## Self-Check: PASSED
All 6 code commits are present, every created file exists, and the full suite and the offline smoke pass.
