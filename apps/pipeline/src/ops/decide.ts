import type { RunManifest } from "@pe/core";

export interface DecideInput {
  manifest: RunManifest | null;
  /** GitHub run status of manifest.renderRunId (queued, in_progress, completed, ...), or null if unknown. */
  renderRunStatus: string | null;
}

export interface Decision {
  action: "skip" | "full";
  reason: string;
}

const IN_FLIGHT = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);
const COMPLETE = new Set(["rendered", "dry-complete", "scheduled", "verified-public", "expired", "approval-rejected"]);

/** Pure slot decision for the primary/backup crons. */
export function decideAction(input: DecideInput): Decision {
  const { manifest, renderRunStatus } = input;
  if (!manifest) return { action: "full", reason: "no manifest for today" };
  // D-01 interpreted with D-05 cap: exhausted = complete (a backup rerun would start a second 3-topic loop).
  if (manifest.status === "exhausted") return { action: "skip", reason: "exhausted: 3-topic cap reached for today" };
  if (COMPLETE.has(manifest.status)) return { action: "skip", reason: `already ${manifest.status}` };
  if (manifest.status === "rendering") {
    if (renderRunStatus && IN_FLIGHT.has(renderRunStatus)) return { action: "skip", reason: "primary in progress" };
    return { action: "full", reason: "previous render crashed" };
  }
  return { action: "full", reason: `previous run ${manifest.status}` };
}
