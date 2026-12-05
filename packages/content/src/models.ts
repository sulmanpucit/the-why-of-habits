/** Model IDs are config (R-1): writer is Haiku, checker is the stronger, independent Sonnet. */
export const SCRIPT_MODEL = process.env.SCRIPT_MODEL ?? "claude-haiku-5-5";
export const FACTCHECK_MODEL = process.env.FACTCHECK_MODEL ?? "claude-sonnet-5-5";
export const SCRIPT_EFFORT = "medium" as const;
export const FACTCHECK_EFFORT = "high" as const;
/** Thinking counts toward max_tokens. */
export const SCRIPT_MAX_TOKENS = 64000;
export const FACTCHECK_MAX_TOKENS = 32000;
