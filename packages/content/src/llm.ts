import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { LlmClient } from "@pe/core";

export class LlmUnusableError extends Error {
  constructor(
    message: string,
    readonly stopReason: string | null,
  ) {
    super(message);
    this.name = "LlmUnusableError";
  }
}

interface ParseCapable {
  messages: { stream: (...args: any[]) => { finalMessage: () => Promise<any> } };
}

function redact(msg: string): string {
  const key = process.env.ANTHROPIC_API_KEY;
  return key ? msg.replaceAll(key, "***") : msg;
}

export class AnthropicLlmClient implements LlmClient {
  private readonly client: ParseCapable;

  constructor(client?: ParseCapable) {
    this.client = client ?? (new Anthropic({ maxRetries: 3, timeout: 600_000 }) as unknown as ParseCapable);
  }

  async parse<T>(req: Parameters<LlmClient["parse"]>[0]): Promise<T> {
    let res: any;
    try {
      // Streamed so large max_tokens (adaptive thinking counts toward it) never hits HTTP timeouts.
      res = await this.client.messages.stream({
        model: req.model,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
        output_config: { format: zodOutputFormat(req.schema as never), effort: req.effort },
      }).finalMessage();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // A truncated or malformed structured reply (thinking used up max_tokens) is thrown by the
      // SDK's parse helper as a plain AnthropicError, not an APIError: treat it as an unusable
      // reply so the capped loop retries instead of crashing the run.
      if (err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError)) {
        throw new LlmUnusableError(`LLM output unusable (unparseable structured output: ${redact(msg).slice(0, 160)})`, null);
      }
      throw new Error(redact(msg));
    }
    const stop: string | null = res?.stop_reason ?? null;
    if (stop === "refusal" || stop === "max_tokens" || res?.parsed_output == null) {
      throw new LlmUnusableError(`LLM output unusable (stop_reason=${stop ?? "null"})`, stop);
    }
    return res.parsed_output as T;
  }
}
