/**
 * Conversation-format prototype (quick 261222-ugl): builds the two-voice dialogue track the
 * sample reels play. Each line is synthesised with the production EdgeTtsProvider, trimmed to its
 * spoken words, joined with 250 ms gaps and mixed under a quiet seeded bed. Word timings are
 * shifted onto the joined timeline, and a per-frame loudness envelope per speaker is baked in so
 * the reels can drive mouths and waveforms deterministically.
 *
 * Run:  PE_PYTHON=/path/to/.venv/bin/python pnpm tsx prototypes/conversation/make-audio.ts
 * Out:  packages/video/public/proto/ghosting/{dialogue.m4a,dialogue.json}  (gitignored)
 *
 * Claims and hedges come only from the fact-checked 2026-12-18 script
 * (LeFebvre et al. 2019; Freedman et al. 2018). No new facts.
 */
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EdgeTtsProvider } from "../../packages/audio/src/edgeTts";
import { FalElevenLabsProvider } from "../../packages/audio/src/falElevenLabs";
import { generateBed } from "../../packages/audio/src/bed";
import { mixNarrationWithMusic } from "../../packages/audio/src/mix";
import { probeDurationMs } from "../../packages/audio/src/probe";
import { runBinary } from "../../packages/audio/src/silence";

type Speaker = "mia" | "leo";
interface Line {
  speaker: Speaker;
  text: string;
  /** Optional sticker card the reels pop in while this line plays. */
  card?: { kicker: string; label: string; color: "lime" | "pink" | "blue" | "orange" };
}

/** CONVO_TTS=fal voices both speakers with ElevenLabs v3 (cozy prototype, quick 261222-vc1). */
const USE_FAL = process.env.CONVO_TTS === "fal";
const VOICES: Record<Speaker, string> = USE_FAL
  ? { mia: process.env.ASKER_VOICE || "Matilda", leo: process.env.EXPLAINER_VOICE || "George" }
  : { mia: "en-US-AvaNeural", leo: "en-GB-RyanNeural" };
/** Per-speaker tempo (pitch kept, ffmpeg atempo): <1 slows the voice down. */
const TEMPO: Record<Speaker, number> = {
  mia: Number(process.env.ASKER_TEMPO || 1),
  leo: Number(process.env.EXPLAINER_TEMPO || 1),
};
const GAP_MS = 250;
const LEAD_MS = 40;
const TAIL_MS = 110;
const FPS = 30;

export const DIALOGUE: Line[] = [
  { speaker: "mia", text: "Why do people ghost instead of saying goodbye?" },
  {
    speaker: "leo",
    text: "Ghosting means ending things by cutting off all contact.",
    card: { kicker: "ghosting", label: "cutting off all contact", color: "pink" },
  },
  { speaker: "mia", text: "Just vanishing? Who even does that?" },
  {
    speaker: "leo",
    text: "One study asked ninety-nine young adults. Most had been on both sides.",
    card: { kicker: "2019 study", label: "99 young adults", color: "lime" },
  },
  { speaker: "mia", text: "Both sides? Then why not just talk?" },
  {
    speaker: "leo",
    text: "Psychologists think a quiet exit can feel easier than talking.",
    card: { kicker: "psychologists think", label: "quiet exit = easier", color: "blue" },
  },
  { speaker: "mia", text: "But why are some people fine with it?" },
  {
    speaker: "leo",
    text: "One study looked at destiny beliefs. People with strong ones felt more positive toward ghosting.",
    card: { kicker: "2018 study", label: "destiny beliefs", color: "lime" },
  },
  { speaker: "mia", text: "And people with growth beliefs?" },
  {
    speaker: "leo",
    text: "The opposite. To them, ghosting seemed less acceptable.",
    card: { kicker: "growth beliefs", label: "the opposite", color: "orange" },
  },
  {
    speaker: "mia",
    text: "So beliefs about love shape how people leave?",
    card: { kicker: "beliefs about love", label: "shape how we leave", color: "pink" },
  },
  { speaker: "leo", text: "Psychologists think so. Which is why we keep asking..." },
  { speaker: "mia", text: "Why do people ghost instead of saying goodbye?" },
];

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const outDir = process.env.CONVO_OUT
  ? path.resolve(process.env.CONVO_OUT)
  : path.join(repoRoot, "packages", "video", "public", "proto", "ghosting");

/** Mono f32 PCM at 48 kHz -> per-frame RMS (0..1, normalised to the loudest frame). */
async function envelope(wav: string, frames: number): Promise<number[]> {
  const raw = path.join(path.dirname(wav), `${path.basename(wav)}.f32`);
  await runBinary("ffmpeg", ["-hide_banner", "-nostats", "-y", "-i", wav, "-ac", "1", "-ar", "48000", "-f", "f32le", raw]);
  const buf = await readFile(raw);
  const samples = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
  const per = 48000 / FPS;
  const out: number[] = [];
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    let n = 0;
    for (let i = Math.floor(f * per); i < Math.min(samples.length, Math.floor((f + 1) * per)); i++) {
      sum += samples[i]! * samples[i]!;
      n++;
    }
    out.push(n ? Math.sqrt(sum / n) : 0);
  }
  const peak = Math.max(1e-6, ...out);
  return out.map((v) => Math.round(Math.min(1, v / peak) * 1000) / 1000);
}

async function main() {
  if (!process.env.PE_PYTHON) {
    const shared = path.resolve(repoRoot, "..", "..", "..", ".venv", "bin", "python");
    if (existsSync(shared)) process.env.PE_PYTHON = shared;
  }
  await mkdir(outDir, { recursive: true });
  const work = await mkdtemp(path.join(tmpdir(), "pe-convo-"));
  const tts = USE_FAL ? new FalElevenLabsProvider() : new EdgeTtsProvider();
  try {
    const clips: { wav: string; durMs: number }[] = [];
    const lines: {
      speaker: Speaker;
      text: string;
      card?: Line["card"];
      startMs: number;
      endMs: number;
      words: { text: string; startMs: number; endMs: number }[];
    }[] = [];
    let cursor = 0;
    for (const [i, line] of DIALOGUE.entries()) {
      const dir = path.join(work, `l${i}`);
      const r = await tts.synthesize({ text: line.text, voice: VOICES[line.speaker], rate: "+8%", outDir: dir, stability: 0.5 });
      const first = r.words[0]!.startMs;
      const last = r.words[r.words.length - 1]!.endMs;
      const from = Math.max(0, first - LEAD_MS);
      const to = Math.min(r.audioDurationMs, last + TAIL_MS);
      const wav = path.join(dir, "clip.wav");
      await runBinary("ffmpeg", [
        "-hide_banner", "-nostats", "-y", "-i", r.audioPath,
        "-af", `atrim=start=${(from / 1000).toFixed(3)}:end=${(to / 1000).toFixed(3)},asetpts=PTS-STARTPTS,` +
          `${TEMPO[line.speaker] !== 1 ? `atempo=${TEMPO[line.speaker]},` : ""}` +
          `afade=t=in:d=0.015,areverse,afade=t=in:d=0.03,areverse`,
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", wav,
      ]);
      const durMs = await probeDurationMs(wav);
      clips.push({ wav, durMs });
      const tempo = TEMPO[line.speaker];
      const at = (ms: number) => cursor + (ms - from) / tempo;
      lines.push({
        speaker: line.speaker,
        text: line.text,
        ...(line.card ? { card: line.card } : {}),
        startMs: Math.round(cursor),
        endMs: Math.round(cursor + durMs),
        words: r.words.map((w) => ({
          text: w.text,
          startMs: Math.round(at(w.startMs)),
          endMs: Math.round(at(Math.min(w.endMs, to))),
        })),
      });
      cursor += durMs + GAP_MS;
      console.log(`line ${i + 1} ${line.speaker}: ${durMs} ms`);
    }

    // Lead-in pad so the first word lands after the reel's opening pop.
    const LEAD_IN_MS = 300;
    for (const l of lines) {
      l.startMs += LEAD_IN_MS;
      l.endMs += LEAD_IN_MS;
      for (const w of l.words) {
        w.startMs += LEAD_IN_MS;
        w.endMs += LEAD_IN_MS;
      }
    }

    // Join: lead-in silence, then each clip followed by a 250 ms gap (the last gap is dropped).
    const inputs: string[] = [];
    const parts: string[] = [];
    const silence = (ms: number, idx: number) =>
      `anullsrc=r=48000:cl=stereo,atrim=duration=${(ms / 1000).toFixed(3)}[s${idx}]`;
    const graph: string[] = [silence(LEAD_IN_MS, 0)];
    parts.push("[s0]");
    clips.forEach((c, i) => {
      inputs.push("-i", c.wav);
      graph.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo[c${i}]`);
      parts.push(`[c${i}]`);
      if (i < clips.length - 1) {
        graph.push(silence(GAP_MS, i + 1));
        parts.push(`[s${i + 1}]`);
      }
    });
    graph.push(`${parts.join("")}concat=n=${parts.length}:v=0:a=1[out]`);
    const narration = path.join(work, "narration.wav");
    await runBinary("ffmpeg", [
      "-hide_banner", "-nostats", "-y", ...inputs,
      "-filter_complex", graph.join(";"),
      "-map", "[out]", "-c:a", "pcm_s16le", narration,
    ]);
    const narrMs = await probeDurationMs(narration);

    const bed = path.join(work, "bed.wav");
    await generateBed(bed, { seed: "proto:ghosting", durationSec: narrMs / 1000 + 2 });
    const outAudio = path.join(outDir, "dialogue.m4a");
    const mix = await mixNarrationWithMusic({ narrationPath: narration, musicPath: bed, outPath: outAudio, seed: "proto:ghosting", musicOffsetSec: 0 });

    // Per-speaker loudness envelopes (frame-indexed) from the dry voice clips.
    const frames = Math.ceil((mix.durationMs / 1000) * FPS);
    const env = await envelope(narration, frames);
    const speakerAt = (f: number): Speaker | null => {
      const ms = (f / FPS) * 1000;
      const l = lines.find((x) => ms >= x.startMs && ms <= x.endMs);
      return l ? l.speaker : null;
    };
    const envelopes: Record<Speaker, number[]> = { mia: [], leo: [] };
    for (let f = 0; f < frames; f++) {
      const s = speakerAt(f);
      envelopes.mia.push(s === "mia" ? env[f]! : 0);
      envelopes.leo.push(s === "leo" ? env[f]! : 0);
    }

    const json = {
      title: "Why do people ghost instead of saying goodbye?",
      fps: FPS,
      durationMs: mix.durationMs,
      lufs: mix.integratedLufs,
      voices: VOICES,
      sources: [
        "LeFebvre et al. (2019), Imagination, Cognition and Personality",
        "Freedman et al. (2018), Journal of Social and Personal Relationships",
      ],
      lines,
      envelopes,
    };
    await writeFile(path.join(outDir, "dialogue.json"), JSON.stringify(json));
    console.log(`wrote ${outAudio} (${mix.durationMs} ms, ${mix.integratedLufs} LUFS)`);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
