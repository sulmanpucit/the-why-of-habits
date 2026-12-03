---
status: complete
date: 2026-12-03
---

# Quick task 261203-qhk: question-first script format (D-17)

Implements owner decision D-17. Every script now has four fixed parts.

1. **Title question.** The script opens with the title question, word for word. A lint rule checks this, and `spokenTitle.ts` spells out any numbers in the title.
2. **Open-loop twist.** The twist comes next. `hookCheck` now checks sentence 2, which must not answer the question. `question` was removed from the hook patterns, so 5 remain.
3. **Body.** It gives 2–3 reasons. A soft lint rule (rewrite feedback only) requires a re-hook phrase in the middle third, using `REHOOK_PHRASES`.
4. **Payoff.** It loops back to the question. Loops are always on, and the 02-11 loop share and no-twice rules are gone.

**Other changes**
- The prompt states the four parts with timings and quotes the opening sentence word for word.
- A new lint rule caps the last sentence of each beat at 10 words. This prevents the QA rule against beats over 5.5 s from failing.
- The fixtures were rewritten to follow D-17. The fixture audio was regenerated locally with edge Ryan; no fal or Anthropic call was made.

**Checks**
- vitest: 503 tests passed.
- `smoke:dry-run`: passed with QA 10/10. Video 47.07 s, -14.0 LUFS, longest beat 4.1 s, first word at 0 ms.
- All 81 backlog titles convert cleanly. Only `dunbar-150-friends` was respelled ("one hundred fifty"). It is a myth-check topic, so its script must declare the "debunks" stance.

**Deviations**
- The metadata description now opens with the title question.
- The fixture archetype is because-reasons.
- The variation e2e repeat run swaps in the title sentence.
