/**
 * Motion helpers: springy pops with velocity-driven squash and stretch, decaying bumps and
 * deterministic blink schedules. All pure functions of the frame.
 */
import { Easing, interpolate, random, spring } from "remotion";

export const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export interface PopCfg {
  damping?: number;
  stiffness?: number;
  mass?: number;
}

/** Bouncy 0 -> 1 spring that overshoots, starting at `start`. */
export function pop(frame: number, start: number, fps: number, cfg: PopCfg = {}): number {
  return spring({
    frame: frame - start,
    fps,
    config: { damping: cfg.damping ?? 9, stiffness: cfg.stiffness ?? 170, mass: cfg.mass ?? 0.7 },
  });
}

/**
 * Pop with squash and stretch: the shape stretches along its travel while the spring is fast,
 * then squashes as it overshoots and settles. Returns CSS-ready scale pair.
 */
export function squashPop(
  frame: number,
  start: number,
  fps: number,
  cfg: PopCfg & { amount?: number } = {},
): { s: number; sx: number; sy: number } {
  const s = pop(frame, start, fps, cfg);
  const prev = pop(frame - 1, start, fps, cfg);
  const v = s - prev;
  const k = Math.max(-0.28, Math.min(0.28, v * (cfg.amount ?? 1.6)));
  return { s, sx: Math.max(0, s * (1 - k * 0.7)), sy: Math.max(0, s * (1 + k)) };
}

/** Exit: fast scale-down with a tiny anticipation swell. */
export function popOut(frame: number, start: number, dur = 7): number {
  return interpolate(frame, [start, start + 2, start + dur], [1, 1.08, 0], {
    ...CLAMP,
    easing: Easing.in(Easing.back(1.4)),
  });
}

/** Most recent onset bump: 0 -> 1 -> 0 over `len` frames after the latest onset <= frame. */
export function bump(frame: number, onsets: number[], len = 10): number {
  let latest = -Infinity;
  for (const t of onsets) if (t <= frame && t > latest) latest = t;
  const dt = frame - latest;
  if (dt < 0 || dt > len) return 0;
  return Math.sin((dt / len) * Math.PI) * Math.exp(-dt / (len * 0.9));
}

/** Eyelid openness (1 open, ~0.06 shut) with seeded blinks every 2.2-4.2 s, and some doubles. */
export function blink(frame: number, seed: string, fps: number, total = 4000): number {
  const lid = (a: number) =>
    interpolate(frame, [a, a + 3, a + 5, a + 8], [1, 0.06, 0.06, 1], { ...CLAMP, easing: Easing.inOut(Easing.quad) });
  let t = Math.round(fps * (0.6 + random(`${seed}:b0`) * 1.4));
  let open = 1;
  for (let i = 1; t < total && t <= frame + 1; i++) {
    open = Math.min(open, lid(t));
    if (random(`${seed}:d${i}`) < 0.22) open = Math.min(open, lid(t + 10));
    t += Math.round(fps * (2.2 + random(`${seed}:b${i}`) * 2));
  }
  return open;
}

/** Gentle idle bob, -1..1, phase-offset per seed. */
export function idle(frame: number, seed: string, period = 64): number {
  return Math.sin((frame / period) * Math.PI * 2 + random(`${seed}:idle`) * 6.28);
}
