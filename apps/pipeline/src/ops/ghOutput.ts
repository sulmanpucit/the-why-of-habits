import { appendFileSync } from "node:fs";
import { redactSecrets } from "../dryrun/stages/audio";

/** Append `key=value` to $GITHUB_OUTPUT when set. Newlines would allow output injection (T-03-03-05). */
export function setOutput(key: string, value: string): void {
  if (/[\r\n]/.test(key) || /[\r\n]/.test(value) || key.includes("=")) {
    throw new Error(`invalid GitHub output ${key}: contains newline`);
  }
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, `${key}=${value}\n`);
}

/** Append markdown to the job summary when set; secrets are redacted. */
export function appendSummary(markdown: string): void {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, redactSecrets(markdown) + "\n");
}
