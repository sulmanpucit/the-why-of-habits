import { BEAT_LIMITS } from "@pe/core";

/**
 * Every QA threshold in one place (RESEARCH Pattern 10, A9 tolerances). Checks read these;
 * nothing under checks/ hard-codes a QA number.
 */
export const QA_THRESHOLDS = {
  // Container
  width: 1080,
  height: 1920,
  codec: "h264",
  pixFmt: "yuv420p",
  fps: 30,
  audioCodec: "aac",
  // Duration
  minDurSec: 30,
  maxDurSec: 60,
  maxMixDeltaSec: 1.0,
  // Audio presence
  minMeanVolumeDb: -45,
  maxDeadAirSec: 2.5,
  /** silencedetect noise floor for dead air. */
  silenceNoiseDb: -50,
  // Loudness (EBU R128 on the MP4 audio)
  lufsTarget: -14,
  lufsTol: 1,
  maxTruePeakDb: -1.0,
  // Beats (D-02): imported, not retyped
  maxBeatMs: BEAT_LIMITS.maxBeatMs,
  // Contrast (D-04, neon tokens only)
  minTextContrast: 4.5,
  minDimContrast: 3.0,
  minFrameContrast: 3.0,
  maxLowContrastFrac: 0.05,
  frameSampleEverySec: 2,
  // Frame 0 / hook (SCRIPT-03)
  maxFirstWordMs: 100,
  minFrame0StdDev: 6,
  // Captions
  maxTokensPerPage: 3,
  // Overflow heuristic fallback (RESEARCH A2): glyph width in em plus a 12% safety margin
  heuristicCharW: 0.62,
  heuristicMargin: 1.12,
} as const;

export type QaThresholds = typeof QA_THRESHOLDS;
