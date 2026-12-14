import { existsSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { OpsStateSchema } from "@pe/core";
import type { OpsState } from "@pe/core";

export async function readOpsState(stateDir: string): Promise<OpsState | null> {
  const file = path.join(stateDir, "ops.json");
  if (!existsSync(file)) return null;
  return OpsStateSchema.parse(JSON.parse(await readFile(file, "utf8")));
}

export async function writeOpsState(stateDir: string, s: OpsState): Promise<void> {
  const file = path.join(stateDir, "ops.json");
  const tmp = `${file}.tmp-${process.pid}`;
  await writeFile(tmp, JSON.stringify(OpsStateSchema.parse(s), null, 2) + "\n");
  await rename(tmp, file);
}
