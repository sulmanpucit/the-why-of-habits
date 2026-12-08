/**
 * Neon beat-type library (D-02, D-03 revised 2026-12-03). Pure zod, no React, no Node imports
 * (bundled by Remotion). The script LLM picks one beat per visual unit; the renderer (plan 02-15)
 * draws exactly these types, so nothing outside this contract can reach the screen (T-02-07-1).
 */
import { z } from "zod";
import { ICON_NAMES } from "./tokens";

export const BEAT_TYPES = [
  "object-action",
  "crossed-out",
  "eye",
  "kinetic-word",
  "counter",
  "chain-reaction",
  "people-group",
  "copy-pair",
  "grid-fill",
  "icon-pulse",
  "closing-ring",
  "progress-bar",
  "notification-badge",
  "transform",
  "timeline",
  "toggle-switch",
] as const;

export const BEAT_ACTIONS = ["slide-in", "slide-out", "drop", "shake", "spin", "grow"] as const;
export const EYE_MODES = ["blink", "close", "watch"] as const;
export const TOGGLE_STATES = ["on", "off"] as const;
/** Every value the flat LLM `mode` field may carry (plus the "none" sentinel in the LLM schema). */
export const BEAT_MODES = [...BEAT_ACTIONS, ...EYE_MODES, ...TOGGLE_STATES] as const;

/** Custom-drawn primitives (renderer-owned SVG, not lucide). */
export const PRIM_SUBJECTS = ["chair-table", "chair", "table", "figure", "question"] as const;

/** Lucide icon whitelist. Plan 02-15 checks every name resolves in lucide-react. */
export const BEAT_ICONS = [
  ...ICON_NAMES,
  "Dog",
  "Cat",
  "PawPrint",
  "Bed",
  "Car",
  "Key",
  "Lock",
  "ShoppingCart",
  "Utensils",
  "Music",
  "Moon",
  "Sun",
  "Book",
  "Gift",
  "Mail",
  "Briefcase",
  "User",
  "Handshake",
  "ThumbsUp",
  "Trash2",
  "Timer",
  "Calendar",
  "Check",
  "X",
  "Zap",
  "Star",
  "Wallet",
  "DollarSign",
  "Laptop",
  "Tv",
  "Headphones",
  "Camera",
  "Dumbbell",
  "Shirt",
  "Hourglass",
  "Megaphone",
] as const;

export const VISUAL_SUBJECTS = [...PRIM_SUBJECTS, ...BEAT_ICONS] as const;

/**
 * label/word/tag/tick: on-screen text caps. splitWords/minUnitWords: the splitBeats rule.
 * maxUnitWords: lint cap (12 words is about 4.8 s with Brian; 14 words measured 5.6 s live on 2026-12-08). maxBeatMs: the "about 5 s" of D-02 with 10%
 * tolerance for TTS speed (plan 02-10 QA reads it from here).
 */
export const BEAT_LIMITS = {
  label: 14,
  word: 10,
  tag: 12,
  tick: 8,
  splitWords: 12,
  minUnitWords: 4,
  maxUnitWords: 12,
  maxBeatMs: 5500,
} as const;

export type BeatType = (typeof BEAT_TYPES)[number];
export type BeatIcon = (typeof BEAT_ICONS)[number];
export type VisualSubject = (typeof VISUAL_SUBJECTS)[number];
export type BeatMode = (typeof BEAT_MODES)[number];

/** On-screen text charset: no markup, no quotes beyond the apostrophe. */
export const LABEL_CHARSET = /^[A-Za-z0-9 %$/&'.,!?-]*$/;

const text = (max: number) => z.string().min(1).max(max).regex(LABEL_CHARSET, "label has a character outside A-Z a-z 0-9 space % $ / & ' . , ! ? -");
const Label = text(BEAT_LIMITS.label);
const Tag = text(BEAT_LIMITS.tag);
const Tick = text(BEAT_LIMITS.tick);
const Word = z
  .string()
  .regex(new RegExp(`^[A-Za-z]{1,${BEAT_LIMITS.word}}$`), `word must be 1-${BEAT_LIMITS.word} letters, no digits or spaces`);
const Subject = z.enum(VISUAL_SUBJECTS);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

const beat = <T extends BeatType, P extends z.ZodType>(type: T, params: P) => z.object({ type: z.literal(type), params });

export const BeatSpecSchema = z.discriminatedUnion("type", [
  beat("object-action", z.object({ subject: Subject, action: z.enum(BEAT_ACTIONS), label: Label.optional() })),
  beat("crossed-out", z.object({ subject: Subject, label: Label.optional() })),
  beat("eye", z.object({ mode: z.enum(EYE_MODES), label: Label.optional() })),
  beat("kinetic-word", z.object({ word: Word, tag: Tag.optional() })),
  beat("counter", z.object({ to: int(1, 9999), unit: Label, badge: Tag.optional() })),
  beat("chain-reaction", z.object({ count: int(3, 7), startLabel: Tag, endLabel: Tag })),
  beat(
    "people-group",
    z.object({ count: int(2, 5), highlight: int(0, 4), links: z.boolean() }).superRefine((p, ctx) => {
      if (p.highlight >= p.count) {
        ctx.addIssue({ code: "custom", path: ["highlight"], message: `highlight must be 0..${p.count - 1} (less than count)` });
      }
    }),
  ),
  beat("copy-pair", z.object({ subject: Subject })),
  beat(
    "grid-fill",
    z
      .object({ subject: Subject, count: int(4, 20), filled: int(0, 20), caption: Label.optional() })
      .superRefine((p, ctx) => {
        if (p.filled > p.count) {
          ctx.addIssue({ code: "custom", path: ["filled"], message: `filled must be 0..${p.count} (at most count)` });
        }
      }),
  ),
  beat("icon-pulse", z.object({ subject: Subject, rays: z.boolean() })),
  beat("closing-ring", z.object({ subject: Subject })),
  beat("progress-bar", z.object({ percent: int(0, 100), stall: z.boolean(), subject: Subject.optional() })),
  beat("notification-badge", z.object({ subject: Subject, count: int(1, 9) })),
  beat("transform", z.object({ from: Subject, to: Subject })),
  beat("timeline", z.object({ ticks: z.array(Tick).min(2).max(4), marker: Label })),
  beat("toggle-switch", z.object({ label: Tag, to: z.enum(TOGGLE_STATES) })),
]);

export type BeatSpec = z.infer<typeof BeatSpecSchema>;

/**
 * Flat LLM-facing visual: every field required, sentinels for unused ("none", "", 0, [], false).
 * Structured-output friendly (no unions); beatFromLlm turns it into a typed BeatSpec.
 */
export const LlmVisualSchema = z.object({
  type: z.enum(BEAT_TYPES),
  subject: z.enum([...VISUAL_SUBJECTS, "none"]),
  subject2: z.enum([...VISUAL_SUBJECTS, "none"]),
  mode: z.enum([...BEAT_MODES, "none"]),
  label: z.string(),
  label2: z.string(),
  ticks: z.array(z.string()),
  count: z.number(),
  value: z.number(),
  flag: z.boolean(),
});
export type LlmVisual = z.infer<typeof LlmVisualSchema>;

export class BeatParamError extends Error {
  constructor(
    readonly beatType: string,
    readonly field: string,
    detail: string,
  ) {
    super(`${beatType}: ${field} ${detail}`);
    this.name = "BeatParamError";
  }
}

type Src = "subject" | "subject2" | "mode" | "label" | "label2" | "ticks" | "count" | "value" | "flag";
/** param name -> [flat LLM field, kind]. kind "int0" keeps 0 as a real value; "int" treats 0 as absent. */
type Kind = "str" | "upper" | "int" | "int0" | "bool" | "list";
const FIELD_TABLE: Record<BeatType, Record<string, [Src, Kind]>> = {
  "object-action": { subject: ["subject", "str"], action: ["mode", "str"], label: ["label", "str"] },
  "crossed-out": { subject: ["subject", "str"], label: ["label", "str"] },
  eye: { mode: ["mode", "str"], label: ["label", "str"] },
  "kinetic-word": { word: ["label", "upper"], tag: ["label2", "str"] },
  counter: { to: ["value", "int"], unit: ["label", "str"], badge: ["label2", "str"] },
  "chain-reaction": { count: ["count", "int"], startLabel: ["label", "str"], endLabel: ["label2", "str"] },
  "people-group": { count: ["count", "int"], highlight: ["value", "int0"], links: ["flag", "bool"] },
  "copy-pair": { subject: ["subject", "str"] },
  "grid-fill": { subject: ["subject", "str"], count: ["count", "int"], filled: ["value", "int0"], caption: ["label", "str"] },
  "icon-pulse": { subject: ["subject", "str"], rays: ["flag", "bool"] },
  "closing-ring": { subject: ["subject", "str"] },
  "progress-bar": { percent: ["value", "int0"], stall: ["flag", "bool"], subject: ["subject", "str"] },
  "notification-badge": { subject: ["subject", "str"], count: ["count", "int"] },
  transform: { from: ["subject", "str"], to: ["subject2", "str"] },
  timeline: { ticks: ["ticks", "list"], marker: ["label", "str"] },
  "toggle-switch": { label: ["label", "str"], to: ["mode", "str"] },
};

function pick(v: LlmVisual, src: Src, kind: Kind): unknown {
  const raw = v[src];
  switch (kind) {
    case "str":
    case "upper": {
      const s = String(raw).trim();
      if (s === "" || s === "none") return undefined;
      return kind === "upper" ? s.toUpperCase() : s;
    }
    case "int":
    case "int0": {
      const n = Number(raw);
      if (kind === "int" && n === 0) return undefined;
      return Number.isFinite(n) ? Math.round(n) : n;
    }
    case "bool":
      return Boolean(raw);
    case "list": {
      const a = (raw as string[]).map((s) => s.trim()).filter((s) => s !== "" && s !== "none");
      return a.length ? a : undefined;
    }
  }
}

/** Maps the flat LLM visual to a typed BeatSpec. Never clamps: anything invalid throws BeatParamError. */
export function beatFromLlm(v: LlmVisual): BeatSpec {
  const table = FIELD_TABLE[v.type as BeatType];
  if (!table) throw new BeatParamError(String(v.type), "type", `is not one of ${BEAT_TYPES.join(", ")}`);
  const params: Record<string, unknown> = {};
  for (const [param, [src, kind]] of Object.entries(table)) {
    const val = pick(v, src, kind);
    if (val !== undefined) params[param] = val;
  }
  const r = BeatSpecSchema.safeParse({ type: v.type, params });
  if (r.success) return r.data;
  const issue = r.error.issues[0]!;
  const param = String(issue.path[1] ?? issue.path[0] ?? "params");
  const src = table[param]?.[0];
  const field = src ? `${param} (from ${src})` : param;
  const missing = params[param] === undefined && param in table;
  throw new BeatParamError(v.type, field, missing ? "is required but missing or a sentinel" : `is invalid: ${issue.message}`);
}

export type BeatSpan = { fromMs: number; toMs: number };

/**
 * Contiguous on-screen spans: beat 0 starts at 0, each beat runs until the next one starts,
 * and the last ends at its own endMs (capped at audioEndMs). Never negative.
 */
export function beatSpans(beats: ReadonlyArray<{ startMs: number; endMs: number }>, audioEndMs: number): BeatSpan[] {
  const froms: number[] = [];
  beats.forEach((b, i) => {
    const prev = i === 0 ? 0 : froms[i - 1]!;
    froms.push(i === 0 ? 0 : Math.max(prev, b.startMs));
  });
  return beats.map((b, i) => {
    const fromMs = froms[i]!;
    const raw = i + 1 < beats.length ? froms[i + 1]! : Math.min(b.endMs, audioEndMs);
    return { fromMs, toMs: Math.max(fromMs, raw) };
  });
}
