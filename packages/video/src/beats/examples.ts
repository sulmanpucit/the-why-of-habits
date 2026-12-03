import type { BeatSpec } from "@pe/core";

/**
 * One example per beat type, using the approved spike 001 values ("Why do people push their chair
 * in?"). Drives the NeonGallery composition and the beat stills; every entry parses with BeatSpecSchema.
 */
export const BEAT_EXAMPLES: BeatSpec[] = [
  { type: "object-action", params: { subject: "chair-table", action: "slide-in" } },
  { type: "crossed-out", params: { subject: "question", label: "Nobody asked" } },
  { type: "eye", params: { mode: "close", label: "Nobody looking"} },
  { type: "kinetic-word", params: { word: "HABIT", tag: "Reason 1" } },
  { type: "counter", params: { to: 300, unit: "repetitions", badge: "AUTOMATIC" } },
  { type: "chain-reaction", params: { count: 6, startLabel: "stand up", endLabel: "chair in" } },
  { type: "people-group", params: { count: 3, highlight: 1, links: true } },
  { type: "copy-pair", params: { subject: "chair-table" } },
  { type: "grid-fill", params: { subject: "chair-table", count: 9, filled: 9, caption: "shared spaces" } },
  { type: "icon-pulse", params: { subject: "Heart", rays: true } },
  { type: "closing-ring", params: { subject: "Check" } },
  { type: "progress-bar", params: { percent: 90, stall: true, subject: "chair-table" } },
  { type: "notification-badge", params: { subject: "Bell", count: 3 } },
  { type: "transform", params: { from: "chair", to: "Brain" } },
  { type: "timeline", params: { ticks: ["age 5", "15", "30"], marker: "habit" } },
  { type: "toggle-switch", params: { label: "AUTOPILOT", to: "on" } },
];
