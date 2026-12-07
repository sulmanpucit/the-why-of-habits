/** Model IDs are config (R-1). Owner decision 2026-12-07: Sonnet writes (Haiku missed too many rules at once); the checker is a separate Sonnet call with its own hostile prompt and source records. */
export const SCRIPT_MODEL = process.env.SCRIPT_MODEL ?? "claude-sonnet-5-5";
export const FACTCHECK_MODEL = process.env.FACTCHECK_MODEL ?? "claude-sonnet-5-5";
export const SCRIPT_EFFORT = "medium" as const;
export const FACTCHECK_EFFORT = "high" as const;
/** Thinking counts toward max_tokens. */
export const SCRIPT_MAX_TOKENS = 64000;
export const FACTCHECK_MAX_TOKENS = 32000;
/** Writer attempts per script (owner decision 2026-12-05: 3 -> 5 so checker feedback can be applied). */
export const SCRIPT_MAX_ATTEMPTS = 5;
