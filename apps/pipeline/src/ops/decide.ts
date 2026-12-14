import type { LedgerEntry, RunManifest } from "@pe/core";

export interface DecideInput {
  manifest: RunManifest | null;
  /** GitHub run status of the manifest's active run (publishRunId ?? renderRunId), or null if unknown. */
  renderRunStatus: string | null;
  /** Ledger entry for the date (03-05), if any. */
  ledger?: LedgerEntry | null;
  /** Owner review decision on the manifest's active run (D-10), if any. */
  approval?: "approved" | "rejected" | null;
  mode?: "dry" | "live";
}

export interface Decision {
  action: "skip" | "full" | "publish-only";
  reason: string;
  renderRunId?: string;
  markStatus?: "approval-rejected";
}

export const IN_FLIGHT = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);
const COMPLETE = new Set(["dry-complete", "scheduled", "verified-public", "expired", "approval-rejected"]);

/** Pure slot decision for the primary/backup crons. */
export function decideAction(input: DecideInput): Decision {
  const { manifest, renderRunStatus } = input;
  const ledger = input.ledger ?? null;
  const approval = input.approval ?? null;
  const mode = input.mode ?? "dry";
  if (ledger && (ledger.state === "scheduled" || ledger.state === "verified-public")) {
    return { action: "skip", reason: `already ${ledger.state}` };
  }
  if (!manifest) return { action: "full", reason: "no manifest for today" };
  // D-01 interpreted with D-05 cap: exhausted = complete (a backup rerun would start a second 3-topic loop).
  if (manifest.status === "exhausted") return { action: "skip", reason: "exhausted: 3-topic cap reached for today" };
  if (manifest.status === "rendered") {
    if (mode !== "live") return { action: "skip", reason: "already rendered (dry mode)" };
    if (renderRunStatus && IN_FLIGHT.has(renderRunStatus)) {
      return { action: "skip", reason: "awaiting approval or publishing" };
    }
    // D-10: an explicit owner rejection is a decision, not a failure; never re-request approval.
    if (approval === "rejected") {
      return { action: "skip", reason: "owner rejected approval", markStatus: "approval-rejected" };
    }
    if (ledger?.state === "failed" && ledger.assert?.ok === false) {
      return { action: "skip", reason: "upload rejected, owner action needed" };
    }
    return { action: "publish-only", reason: "rendered but not scheduled", renderRunId: manifest.renderRunId };
  }
  if (COMPLETE.has(manifest.status)) return { action: "skip", reason: `already ${manifest.status}` };
  if (manifest.status === "rendering") {
    if (renderRunStatus && IN_FLIGHT.has(renderRunStatus)) return { action: "skip", reason: "primary in progress" };
    return { action: "full", reason: "previous render crashed" };
  }
  return { action: "full", reason: `previous run ${manifest.status}` };
}
