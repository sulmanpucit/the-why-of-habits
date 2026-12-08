---
phase: 02-content-engine-audio-local-dry-run
plan: 13
status: complete
completed: 2026-12-08
---

# 02-13 Summary: live dry runs, runbook, final benchmark and review pack

## Task 1: live dry runs

Three runs cleared live, with no offline mode and QA passed. Their plans differ pairwise on every axis.

| Run | Attempts |
|---|---|
| 2026-12-05-hate-asking-for-help-8 | 3 |
| 2026-12-06-why-people-ghost | 4 |
| 2026-12-08-baby-voice-for-dogs | 2 |

Full evidence is in docs/DRY-RUN.md, under "Live evidence".

- **Criterion 5:** `qa --run-dir` exits 0 on the ghost run and 12 on a copy with a 10 s lavfi clip.
- **Criterion 2:** factLoop and factGates pass (12/12).
- `git diff --exit-code data/` exits 0, and `grep sk-ant-` over out/live-demo totals 0.

### Failed closed (stay queued, need re-sourcing)

These topics' sources do not test the habit itself:

- talk-to-pets-like-people
- pushing-your-chair-in
- never-post-photos

## Changes made while getting runs to clear

**Code defects fixed:**
- Haiku adaptive thinking overflowed max_tokens. LLM calls now stream, with script 64k and checker 32k ceilings.
- The SDK threw on truncated JSON and crashed the run. It now counts as a retryable unusable reply.
- Rewrites did not receive the previous draft, so checker issues never converged. The loop now passes it, and the prompt asks for a minimal revision.
- The checker was not shown authors, so a correct author name was flagged as fabricated. Source blocks now include authors.
- Gates stopped at the first failure. Cheap gates now report together; the paid checker runs only on clean scripts.
- Surplus visuals are trimmed, and a visual shortfall gets one in-attempt repair call.
- A 14-word unit ran 5.6 s, over the 5.5 s QA limit. `maxUnitWords` went from 14 to 12, which is stricter.
- Hashtags were cut mid-word (#UnderestimatingOthersWillingn) or meaningless (#Directed). Tags now use whole words; four tags in total.

**Prompt wording** (prompts.ts, guides.ts and the checker prompt):
- per-type cap and the twist-pattern opener
- claim-strength hedge mapping and shortlist-only visual types
- no "disorder", and no researcher names
- re-check the fixed rules before answering
- the checker must not fight the D-17 opener, twist opener or loop ending

**Owner decisions** (each recorded in code comments and docs/DRY-RUN.md):
- 2026-12-05: writer attempts go from 3 to 5 (`SCRIPT_MAX_ATTEMPTS`).
- 2026-12-07: Sonnet writes scripts (`SCRIPT_MODEL` claude-sonnet-5-5). Haiku could not meet every rule within the cap.
- 2026-12-07: "block serious only". On the final attempt, wording-only checker notes (hedging, payoff, spelling, label downgrades) pass and are recorded as `accepted` in factcheck.json. Serious issues always block. The suggested wording is not auto-applied, because there is no reliable text anchor.
- 2026-12-08: the checker accepts study-to-habit links that are clearly framed as inference.

**Cost:** Sonnet writing raises the script cost to an estimated $3-6/month. Live testing used roughly $10-20 of API time in total (estimate).

## Task 2: final benchmark and review pack

**Benchmark:** run 48177083630 printed `D-05 final: PASS` (full quality, neon75 c2 214.48 s, 20.1% memory, framemd5 equal). The verbatim output is in docs/BENCHMARK.md. The temporary branch is deleted (API returns 404).

**Review pack**, in `out/review/phase2/`:
- `1-hate-asking-for-help.mp4`, `2-why-people-ghost.mp4`, `3-baby-voice-for-dogs.mp4`
- `*-contact.png`: 6 stills per video, at 0%, 10%, 30%, 50%, 70% and 90%
- `metadata.md`: titles, descriptions and hashtags
- `stills-beats/`: one still per neon beat type (16). The `out/stills/neon75` folder named in the plan does not exist; the per-type stills cover it.

**Tests:** 523 passed, 1 skipped.
