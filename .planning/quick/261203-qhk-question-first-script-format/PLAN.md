---
quick_id: 261203-qhk
slug: question-first-script-format
date: 2026-12-03
decision: D-17 (02-CONTEXT.md, owner-approved 2026-12-03)
status: planned
---

# Quick 261203-qhk: question-first retention script format (D-17)

Every script follows one structure: the title question first, then a twist, then the body with a re-hook, then a payoff that loops.

## Tasks (TDD: failing tests first in each)

1. **Spoken title and opener lint.**
   - Add `packages/content/src/spokenTitle.ts`, which handles digits to words, word normalization and a per-title validity check.
   - Add `lintFormat(llm, topic)` to `lint.ts`. Sentence 1 of beat 0 must equal the spoken title, ignoring case and punctuation. A miss gives rewrite feedback that quotes the exact sentence.
   - Add a soft re-hook rule. Some sentence in the middle third of beats must contain a phrase from `REHOOK_PHRASES` in `guides.ts`.
   - Wire `lintFormat` into the dry-run lint gate and the `script` command.
   - Check every title in `data/topics.json`, and report the failures without editing the backlog.
2. **The twist governs the hook check.**
   - `hookMatchesPattern` checks sentence 2 of beat 0 and rejects a twist that answers the question outright.
   - Remove `question` from `HOOK_PATTERNS`, which leaves five.
   - Update `HOOK_GUIDES`, `DEFAULT_PLAN` and the variation tests.
3. **Loops are always on.**
   - The variation engine always sets `loop: true` and `tailMs: 0`.
   - Remove `loopShare` and the no-loop-twice rule.
   - The variation gate always applies the loop-ending rules: an open last sentence, and a last visual that repeats the first visual.
4. **Prompt.**
   - Rewrite `SCRIPT_SYSTEM` and `buildScriptPrompt` to give the four-part structure with its timings.
   - Add the bans: no intros, no "in this video", no "let's dive in", and the first word comes immediately.
   - State the literal spoken title sentence.
5. **Fixtures and fakes.**
   - Rewrite the canned script (`llm-script.json`, plus the myth and medical variants) to D-17, close to the owner's example. Set `plan.json` to loop.
   - Regenerate `narration.mp3` and `words.json` locally with edge Ryan +12%, with FAL_KEY and ANTHROPIC_API_KEY unset.
   - Make the fake writer in `variation.e2e.test.ts` emit D-17 scripts.
6. **Verify.** Run `pnpm vitest run` and `pnpm run smoke:dry-run`.

Out of scope: `packages/qa` and `apps/pipeline/src/dryrun/stages/qa.ts` (02-10 runs in parallel), ROADMAP.md, STATE.md and `data/topics.json`.
