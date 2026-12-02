import { FileStateStore, TopicUnavailableError, selectNextTopic } from "@pe/state";
import { parseArgs } from "../args";

const EXIT_NO_TOPIC = 15;

export async function run(args: string[]): Promise<void> {
  const a = parseArgs(args);
  const date = a.date ?? new Date().toISOString().slice(0, 10);
  const stateDir = a["state-dir"] ?? "data";
  const seed = a.seed ?? date;
  const store = new FileStateStore(stateDir);
  const [topics, history] = await Promise.all([store.loadTopics(), store.loadHistory()]);
  try {
    const t = selectNextTopic(topics, history, { date, seed, ...(a.topic ? { slug: a.topic } : {}) });
    console.log(
      JSON.stringify(
        {
          slug: t.slug,
          title: t.title,
          series: t.series,
          order: t.order,
          conceptKey: t.conceptKey,
          family: t.family,
          evidence: t.evidence,
          mythCheck: t.mythCheck,
        },
        null,
        2,
      ),
    );
  } catch (e) {
    if (e instanceof TopicUnavailableError) {
      console.error(`topic-next: ${e.reason}`);
      process.exitCode = EXIT_NO_TOPIC;
      return;
    }
    throw e;
  }
}
