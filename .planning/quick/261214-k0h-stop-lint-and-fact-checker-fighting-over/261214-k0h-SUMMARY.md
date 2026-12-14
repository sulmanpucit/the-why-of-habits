# Quick 261214-k0h Summary

Stopped the lint gate and fact-checker fighting over sentence length with three changes. The writer now gets one code-counted sentence-length issue. The checker's suggested wording is held to the same length rule. Length-only lint issues pass on the final attempt and are recorded as accepted.

## Changes

1. **Consolidated feedback** (`packages/content/src/lint.ts`): `lintBeats` emits ONE `sentence-length:` issue listing every over-limit sentence in beat order, with its `countWords` count and its limit (12, or 10 for a beat's last sentence), telling the writer to split or cut. Added `sentenceLengthOffenders`, `isSentenceLengthIssue` and `SENTENCE_LENGTH_PREFIX`. A last sentence over 12 words is listed once, with limit 10.
2. **Checker suggestions** (`packages/content/src/factcheck/checker.ts`): one line added to `CHECKER_SYSTEM`. Suggested wording must use 4-12 word sentences and end a beat with at most 10 words. `decideCheck` is untouched.
3. **Final-attempt relaxation** (`apps/pipeline/src/dryrun/gates/lint.ts`): when `attempt >= SCRIPT_MAX_ATTEMPTS` and every issue is sentence-length, the gate passes. The issues go to `ctx.gateData.lint` and `factcheck.json` under `lint`, and a log line is written. Any other issue still rewrites. Gate order is unchanged, so citations and the checker still run after the lint pass.

## Commits
- df3bc62: changes 1 and 2
- the second commit on this branch: change 3 (see `git log`)

## Tests
Full `pnpm vitest run`: 63 files passed, 676 tests passed, 1 skipped. New tests are in `lint.test.ts`, `checker.test.ts` and `apps/pipeline/test/lintFinalAttempt.test.ts`. Those cover final-attempt pass, non-final rewrite, mixed-issue rewrite, and loop-level cases showing the checker still gates on attempt 5.

## Deviations
- The plan's example 13-word sentence contained a comma, which `splitBeats` splits into smaller units. The test sentences are comma-free so they are real offenders.
- The repo has no typecheck script, so none was run.
- `scriptLlmToScript` takes `(llm, topic, plan)`, so the tests wrap it.

## Known Stubs
None.

## Self-Check: PASSED
