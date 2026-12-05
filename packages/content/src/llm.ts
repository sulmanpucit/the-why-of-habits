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
  messages: { parse: (...args: any[]) => Promise<any> };
}

function redact(msg: string): string {
  const key = process.env.ANTHROPIC_API_KEY;
  return key ? msg.replaceAll(key, "***") : msg;
}

export class AnthropicLlmClient implements LlmClient {
  private readonly client: ParseCapable;

  constructor(client?: ParseCapable) {
    this.client = client ?? (new Anthropic({ maxRetries: 3, timeout: 180_000 }) as unknown as ParseCapable);
  }

  async parse<T>(req: Parameters<LlmClient["parse"]>[0]): Promise<T> {
    let res: any;
    try {
      res = await this.client.messages.parse({
        model: req.model,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
        output_config: { format: zodOutputFormat(req.schema as never), effort: req.effort },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(redact(msg));
    }
    const stop: string | null = res?.stop_reason ?? null;
    if (stop === "refusal" || stop === "max_tokens" || res?.parsed_output == null) {
      throw new LlmUnusableError(`LLM output unusable (stop_reason=${stop ?? "null"})`, stop);
    }
    return res.parsed_output as T;
  }
}
