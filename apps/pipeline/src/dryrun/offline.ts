import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { LlmClient } from "@pe/core";
import { REPO_ROOT } from "./context";

/** Repo-relative path of the offline variation plan fixture. */
export const OFFLINE_PLAN_PATH = "fixtures/dry-run/plan.json";

const FIXTURES = path.join(REPO_ROOT, "fixtures/dry-run");
const CANNED: Record<string, string> = {
  script: "llm-script.json",
  factcheck: "llm-factcheck-pass.json",
};

/** Canned LLM for offline runs: no network, output validated by the caller's schema. */
export class OfflineLlm implements LlmClient {
  async parse<T>(req: Parameters<LlmClient["parse"]>[0]): Promise<T> {
    const file = Object.hasOwn(CANNED, req.purpose) ? CANNED[req.purpose] : undefined;
    if (!file) throw new Error(`offline LLM has no fixture for purpose ${req.purpose}`);
    const raw = JSON.parse(await readFile(path.join(FIXTURES, file), "utf8"));
    return req.schema.parse(raw) as T;
  }
}

const CROSSREF = "api.crossref.org/works/";

/** Serves fixtures/dry-run/crossref/<doi-slug>.json for Crossref work lookups; 404 for anything else. */
export const offlineFetch: typeof fetch = async (input) => {
  const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const i = u.indexOf(CROSSREF);
  if (i >= 0) {
    const doi = decodeURIComponent(u.slice(i + CROSSREF.length).split("?")[0]);
    const name = `${doi.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`;
    const file = path.join(FIXTURES, "crossref", name);
    if (path.dirname(file) === path.join(FIXTURES, "crossref") && existsSync(file)) {
      return new Response(await readFile(file, "utf8"), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
  }
  return new Response("not found", { status: 404 });
};
