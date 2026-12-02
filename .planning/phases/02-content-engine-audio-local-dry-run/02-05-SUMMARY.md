---
phase: 02-content-engine-audio-local-dry-run
plan: 05
subsystem: content
tags: [anthropic, structured-output, script, metadata, content]
requires: [02-01]
provides:
  - AnthropicLlmClient (messages.parse + zodOutputFormat), model constants
  - buildScriptPrompt, scriptLlmToScript, lintScriptBase/baseLintGate
  - runScriptLoop (3-attempt gate loop), buildMetadata, SERIES_HASHTAGS
  - "pipeline script" stage command
affects: [02-09, 02-11, 02-12]
tech-stack:
  added: []
  patterns: [injectable LLM client, pluggable ScriptGate loop]
key-files:
  created:
    - packages/content/src/{models,llm,guides,prompts,mapScript,lint,scriptLoop,series,metadata}.ts
    - packages/content/test/{helpers,llm,mapScript,lint,scriptLoop,metadata}.test.ts (helpers.ts is not a test)
    - apps/pipeline/src/commands/script.ts
key-decisions:
  - "Loop exit code 14 for unusable LLM output; mapping failures use 10"
  - "Total length counted as narrations joined by a single space"
requirements-completed: [SCRIPT-01, SCRIPT-02, SCRIPT-03, SCRIPT-04, META-01, TOPIC-03]
duration: ~15 min
completed: 2026-12-02
---

# Phase 2 Plan 05: Content engine script and metadata Summary

Structured Haiku script generation (messages.parse + zodOutputFormat) with a capped, gate-driven rewrite loop, base lint (length/arc/chars/spelling/care) and deterministic policy-complete YouTube metadata.

## Commits
- c77cd9d: LLM client, models, guides, prompts, mapScript
- 4921136: lint and scriptLoop
- 3d2aec6: series, metadata, `script` command

## Tests
`pnpm vitest run packages/content`: 5 files, 46 tests pass. `script` without ANTHROPIC_API_KEY prints the message, exits 14, creates nothing.

## Deviations from Plan
- `source ~/.nvm/nvm.sh` was blocked by the worktree sandbox, so PATH was set directly to the nvm Node 22.22.2 bin dir. No effect on results.
- Added `packages/content/test/helpers.ts` (shared inline topic fixture) so test files do not import each other.
- No tsc typecheck run (no root tsconfig); vitest/tsx transpile only.
- The `script` command was verified only for the missing-key path; the live path is untested (no key, by design). `data/topics.json` is created by 02-02 and was not present here.

## Known Stubs
None. The zero-sources fallback line is intentional and tightened by 02-12.

## Self-Check: PASSED
