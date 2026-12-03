/**
 * The QA gate (RENDER-04, RESEARCH Pattern 10): ten checks on the final MP4 plus its props, in a
 * fixed order. It never throws for a failed check: a thrown error becomes passed:false with the
 * message (T-02-10-3, fail closed).
 */
import type { QaReport, RunRecord, VideoProps } from "@pe/core";
import { checkBeats, checkCaptions, checkContrast, checkIntegrity, checkOverflow } from "./checks/content";
import {
  checkAudio,
  checkContainer,
  checkDuration,
  checkFrame0,
  checkLoudness,
  type CheckResult,
} from "./checks/media";
import { durationSec, probe } from "./probe";

export const QA_CHECK_ORDER = [
  "container",
  "duration",
  "audio",
  "loudness",
  "captions",
  "beats",
  "overflow",
  "contrast",
  "frame0",
  "integrity",
] as const;
export type QaCheckId = (typeof QA_CHECK_ORDER)[number];

export interface QaInput {
  videoPath: string;
  props: VideoProps;
  mixPath: string;
  run: Partial<Pick<RunRecord, "voice" | "provider" | "fallbackFrom">>;
}

const redactMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 400);

async function guard(id: QaCheckId, fn: () => Promise<CheckResult>): Promise<CheckResult> {
  try {
    const res = await fn();
    return { id, passed: res.passed === true, detail: res.detail };
  } catch (e) {
    return { id, passed: false, detail: `check error: ${redactMsg(e)}` };
  }
}

export async function runQa(input: QaInput): Promise<QaReport> {
  const { videoPath, props, mixPath, run } = input;
  let videoDurationMs: number | undefined;
  try {
    const d = durationSec(await probe(videoPath));
    if (Number.isFinite(d)) videoDurationMs = Math.round(d * 1000);
  } catch {
    videoDurationMs = undefined;
  }
  const checks: Record<QaCheckId, () => Promise<CheckResult>> = {
    container: () => checkContainer({ videoPath }),
    duration: () => checkDuration({ videoPath, mixPath }),
    audio: () => checkAudio({ videoPath }),
    loudness: () => checkLoudness({ videoPath }),
    captions: () => checkCaptions({ props, videoDurationMs }),
    beats: () => checkBeats({ props }),
    overflow: () => checkOverflow({ props }),
    contrast: () => checkContrast({ videoPath }),
    frame0: () => checkFrame0({ videoPath, props }),
    integrity: () => checkIntegrity({ run }),
  };
  const results: CheckResult[] = [];
  for (const id of QA_CHECK_ORDER) results.push(await guard(id, checks[id]));
  return { passed: results.every((c) => c.passed), checks: results };
}
