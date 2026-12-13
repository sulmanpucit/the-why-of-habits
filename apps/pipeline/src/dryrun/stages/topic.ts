import { FileStateStore, TopicUnavailableError, selectNextTopic } from "@pe/state";
import type { DryRunContext } from "../context";
import { log } from "../context";
import { EXIT_CODES } from "../types";

/** Loads state from opts.stateDir and picks the topic. Never writes state (R-4). */
export async function topicStage(ctx: DryRunContext): Promise<void> {
  const { opts } = ctx;
  ctx.store = new FileStateStore(opts.stateDir);
  const all = await ctx.store.loadTopics();
  const excluded = new Set(opts.excludeSlugs ?? []);
  const topics = opts.topic === undefined && excluded.size > 0 ? all.filter((t) => !excluded.has(t.slug)) : all;
  ctx.history = await ctx.store.loadHistory();
  try {
    ctx.topic = selectNextTopic(topics, ctx.history, {
      date: opts.date,
      seed: opts.seed ?? opts.date,
      ...(opts.topic !== undefined ? { slug: opts.topic } : {}),
    });
  } catch (err) {
    if (!(err instanceof TopicUnavailableError)) throw err;
    ctx.exitCode = EXIT_CODES.noTopic;
    ctx.error = err.message;
    log(ctx, err.message);
    return;
  }
  log(ctx, `topic ${ctx.topic.slug}`);
}
