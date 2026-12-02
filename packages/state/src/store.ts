import { existsSync, realpathSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HistoryFileSchema, TopicsFileSchema } from "@pe/core";
import type { HistoryRecord, Topic } from "@pe/core";

export interface StateStore {
  loadTopics(): Promise<Topic[]>;
  saveTopics(t: Topic[]): Promise<void>;
  loadHistory(): Promise<HistoryRecord[]>;
  appendHistory(r: HistoryRecord): Promise<void>;
  markTopic(slug: string, status: "used" | "rejected", info: { date?: string; reason?: string }): Promise<void>;
  recordFailure(slug: string, info: { date: string; reason: string }): Promise<void>;
}

const SLUG_RE = /^[a-z0-9-]+$/;

function findRepoRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (;;) {
    if (existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) throw new Error("repo root (pnpm-workspace.yaml) not found");
    dir = up;
  }
}

function real(p: string): string {
  let cur = path.resolve(p);
  const rest: string[] = [];
  while (!existsSync(cur)) {
    rest.unshift(path.basename(cur));
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  return path.join(realpathSync(cur), ...rest);
}

function inside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

export class FileStateStore implements StateStore {
  private readonly dir: string;

  constructor(dir: string) {
    const resolved = real(dir);
    if (!inside(resolved, real(findRepoRoot())) && !inside(resolved, real(os.tmpdir()))) {
      throw new Error(`state dir outside repo root and tmpdir: ${resolved}`);
    }
    this.dir = resolved;
  }

  private get topicsPath(): string {
    return path.join(this.dir, "topics.json");
  }
  private get historyPath(): string {
    return path.join(this.dir, "history.json");
  }

  private async atomicWrite(file: string, data: unknown): Promise<void> {
    const tmp = `${file}.tmp-${process.pid}`;
    await writeFile(tmp, JSON.stringify(data, null, 2) + "\n");
    await rename(tmp, file);
  }

  async loadTopics(): Promise<Topic[]> {
    return TopicsFileSchema.parse(JSON.parse(await readFile(this.topicsPath, "utf8"))).topics;
  }

  async saveTopics(topics: Topic[]): Promise<void> {
    await this.atomicWrite(this.topicsPath, TopicsFileSchema.parse({ version: 1, topics }));
  }

  async loadHistory(): Promise<HistoryRecord[]> {
    return HistoryFileSchema.parse(JSON.parse(await readFile(this.historyPath, "utf8"))).records;
  }

  async appendHistory(r: HistoryRecord): Promise<void> {
    const records = await this.loadHistory();
    await this.atomicWrite(this.historyPath, HistoryFileSchema.parse({ version: 1, records: [...records, r] }));
  }

  private async mutate(slug: string, fn: (t: Topic) => Topic): Promise<void> {
    if (!SLUG_RE.test(slug)) throw new Error(`invalid slug: ${slug}`);
    const topics = await this.loadTopics();
    const i = topics.findIndex((t) => t.slug === slug);
    if (i < 0) throw new Error(`unknown topic: ${slug}`);
    topics[i] = fn(topics[i]);
    await this.saveTopics(topics);
  }

  async markTopic(
    slug: string,
    status: "used" | "rejected",
    info: { date?: string; reason?: string },
  ): Promise<void> {
    await this.mutate(slug, (t) => {
      const next: Topic = { ...t, status };
      if (status === "used" && info.date) next.usedAt = info.date;
      if (status === "rejected" && info.reason) next.rejectReason = info.reason;
      return next;
    });
  }

  async recordFailure(slug: string, info: { date: string; reason: string }): Promise<void> {
    await this.mutate(slug, (t) => ({
      ...t,
      failedAttempts: (t.failedAttempts ?? 0) + 1,
      lastFailure: { date: info.date, reason: info.reason },
    }));
  }
}
