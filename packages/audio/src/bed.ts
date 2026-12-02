import { createHash } from "node:crypto";
import { runBinary } from "./silence";

// A minor pentatonic across two octaves (Hz)
const PENTATONIC = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const STEPS = 16;

function seedBytes(seed: string): Buffer {
  return createHash("sha256").update(`bed:${seed}`).digest();
}

/** Seed-derived 16-step note sequence (frequencies), computed in Node and baked into the expression. */
export function bedNotes(seed: string): number[] {
  const b = seedBytes(seed);
  return Array.from({ length: STEPS }, (_, i) => PENTATONIC[b[i] % PENTATONIC.length]);
}

function freqExpr(notes: number[]): string {
  // nested if(eq(step,i),f_i, ...) over the step index stored in register 0
  let expr = String(notes[notes.length - 1]);
  for (let i = notes.length - 2; i >= 0; i--) expr = `if(eq(ld(0),${i}),${notes[i]},${expr})`;
  return expr;
}

/**
 * Deterministic curious lo-fi bed from lavfi only: seeded pentatonic plucks (every 0.5 s),
 * a soft low pulse (every 1 s) and low-passed brown noise texture. 48 kHz stereo wav at about -24 LUFS.
 */
export async function generateBed(outPath: string, opts: { seed: string; durationSec: number }): Promise<void> {
  const { seed, durationSec } = opts;
  const noiseSeed = seedBytes(seed).readUInt32BE(8);
  const dur = durationSec.toFixed(3);
  const f = freqExpr(bedNotes(seed));
  const pluck =
    `aevalsrc='st(0,mod(floor(t*2),${STEPS}));st(1,${f});` +
    `exp(-7*mod(t,0.5))*(0.5*sin(2*PI*ld(1)*t)+0.25*sin(2*PI*2*ld(1)*t)+0.12*sin(2*PI*3*ld(1)*t))':s=48000:d=${dur}`;
  const pulse = `aevalsrc='0.7*sin(2*PI*55*t)*exp(-9*mod(t,1))':s=48000:d=${dur}`;
  const tex = `anoisesrc=color=brown:seed=${noiseSeed}:amplitude=0.02:sample_rate=48000:duration=${dur},lowpass=f=800`;
  const graph =
    `${pluck}[p];${pulse}[k];${tex}[n];` +
    `[p][k][n]amix=inputs=3:normalize=0:weights=0.6 0.5 1,aformat=sample_fmts=s16:sample_rates=48000:channel_layouts=stereo,loudnorm=I=-24:TP=-3[out]`;
  await runBinary("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-y",
    "-fflags",
    "+bitexact",
    "-filter_complex",
    graph,
    "-map",
    "[out]",
    "-map_metadata",
    "-1",
    "-flags:a",
    "+bitexact",
    "-ar",
    "48000",
    "-ac",
    "2",
    outPath,
  ]);
}
