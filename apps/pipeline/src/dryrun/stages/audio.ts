import { existsSync } from "node:fs";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  detectSilences,
  generateBed,
  loadMusicManifest,
  mixNarrationWithMusic,
  probeDurationMs,
  resolveTrackPath,
  shiftWords,
  snapWordStarts,
  synthesizeWithFallback,
  trimLeadingSilence,
  validateSync,
  verifyTrackFile,
} from "@pe/audio";
import { TtsConfigSchema, WordsFileSchema } from "@pe/core";
import { writeArtifact } from "../artifacts";
import type { DryRunContext } from "../context";
import { REPO_ROOT, log } from "../context";
import type { AudioStageFn, AudioStageInput, AudioStageResult } from "../types";
import { EXIT_CODES } from "../types";

export const MUSIC_DIR = path.join(REPO_ROOT, "assets/music");
export const FIXTURE_DIR = path.join(REPO_ROOT, "fixtures/dry-run");
export const EDGE_FALLBACK = { voice: "en-GB-RyanNeural", rate: "+12%" } as const;

/** Strip secret values from an error message before it reaches logs or artifacts (T-02-06-3). */
export function redactSecrets(msg: string, env: NodeJS.ProcessEnv = process.env): string {
  let out = msg;
  for (const k of ["FAL_KEY", "ANTHROPIC_API_KEY", "YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN", "HC_PING_URL", "TELEGRAM_BOT_TOKEN"]) {
    const v = env[k];
    if (v && v.length >= 4) out = out.replaceAll(v, "***");
  }
  return out;
}

function ttsUnavailable(err: unknown): Error {
  const e = new Error(`no voice available: ${redactSecrets(err instanceof Error ? err.message : String(err))}`);
  e.name = "TtsUnavailableError";
  return e;
}

/** Raw narration + words: live = Brian (fal) then Ryan (edge), fails closed (D-06); offline = fixture. */
async function synthesize(input: AudioStageInput) {
  if (input.offline) {
    const audioPath = path.join(input.outDir, "narration.mp3");
    await copyFile(path.join(FIXTURE_DIR, "narration.mp3"), audioPath);
    const wf = WordsFileSchema.parse(JSON.parse(await readFile(path.join(FIXTURE_DIR, "words.json"), "utf8")));
    await writeFile(path.join(input.outDir, "words.tts.json"), JSON.stringify(wf, null, 2));
    return { audioPath, words: wf.words, provider: "fixture", voice: "fixture" } as const;
  }
  try {
    const res = await synthesizeWithFallback({
      text: input.text,
      outDir: input.outDir,
      tts: TtsConfigSchema.parse({}),
      edge: { ...EDGE_FALLBACK },
      log: (m) => console.warn(redactSecrets(m)),
    });
    await copyFile(res.wordsPath, path.join(input.outDir, "words.tts.json"));
    return res;
  } catch (err) {
    throw ttsUnavailable(err);
  }
}

/** Real audio chain: TTS, leading-silence trim, shift, snap, sync check, music, ducked mix (AUDIO-02, SCRIPT-03). */
export const realAudioStage: AudioStageFn = async (input) => {
  const tts = await synthesize(input);
  const rawMs = await probeDurationMs(tts.audioPath);
  const lead = await detectSilences(tts.audioPath, { audioDurationMs: rawMs });
  const trimmedPath = path.join(input.outDir, "narration.trimmed.mp3");
  const { trimmedMs } = await trimLeadingSilence(tts.audioPath, trimmedPath, lead);
  const shifted = shiftWords(tts.words, -trimmedMs);
  const durationMs = await probeDurationMs(trimmedPath);
  const silences = await detectSilences(trimmedPath, { audioDurationMs: durationMs });
  const { words, snapped } = snapWordStarts(shifted, silences);
  const sync = validateSync(words, { scriptTokenCount: input.scriptTokenCount, audioDurationMs: durationMs, silences });

  const meta = {
    provider: tts.provider,
    voice: tts.voice,
    ...("model" in tts && tts.model ? { model: tts.model } : {}),
    ...("fallbackFrom" in tts && tts.fallbackFrom ? { fallbackFrom: tts.fallbackFrom } : {}),
    ...("fallbackReason" in tts && tts.fallbackReason ? { fallbackReason: redactSecrets(tts.fallbackReason) } : {}),
  };
  await writeFile(
    path.join(input.outDir, "words.json"),
    JSON.stringify({ ...meta, rate: "rate" in tts ? tts.rate : "n/a", words }, null, 2),
  );
  await writeFile(
    path.join(input.outDir, "sync.json"),
    JSON.stringify({ ok: sync.ok, snapped, trimmedMs, issues: sync.issues }, null, 2),
  );

  // Music: a verified manifest track, else the seeded generated bed.
  let musicTrack = input.musicTrack;
  let musicPath: string | undefined;
  if (musicTrack !== "generated") {
    const manifest = await loadMusicManifest(MUSIC_DIR);
    const t = manifest.tracks.find((x) => x.id === musicTrack && !x.blocked);
    if (t && (await verifyTrackFile(t, MUSIC_DIR))) musicPath = resolveTrackPath(t, MUSIC_DIR);
    else {
      console.warn(`dry-run: music track "${musicTrack}" unknown, blocked or failed its hash check; using generated bed`);
      musicTrack = "generated";
    }
  }
  if (!musicPath) {
    musicPath = path.join(input.outDir, "bed.wav");
    await generateBed(musicPath, { seed: input.seed, durationSec: durationMs / 1000 + 2 });
  }

  const mix = await mixNarrationWithMusic({
    narrationPath: trimmedPath,
    musicPath,
    outPath: path.join(input.outDir, "mix.m4a"),
    seed: input.seed,
  });
  await writeFile(
    path.join(input.outDir, "mix.json"),
    JSON.stringify(
      { track: musicTrack, integratedLufs: mix.integratedLufs, truePeakDb: mix.truePeakDb, durationMs: mix.durationMs },
      null,
      2,
    ),
  );

  return {
    narrationPath: trimmedPath,
    words,
    audioDurationMs: durationMs,
    mixPath: mix.outPath,
    mixDurationMs: mix.durationMs,
    ...meta,
    musicTrack,
    loudness: { integratedLufs: mix.integratedLufs, truePeakDb: mix.truePeakDb },
    sync: { ok: sync.ok, snapped, issues: sync.issues },
    trimmedMs,
  } satisfies AudioStageResult;
};

export function scriptTokenCount(narrations: string[]): number {
  return narrations.join(" ").split(/\s+/).filter(Boolean).length;
}

export async function audioStage(ctx: DryRunContext): Promise<void> {
  const script = ctx.script!;
  const narrations = script.scenes.map((s) => s.narration);
  const input: AudioStageInput = {
    text: narrations.join(" "),
    scriptTokenCount: scriptTokenCount(narrations),
    outDir: ctx.outDir,
    seed: ctx.plan.seed,
    musicTrack: ctx.plan.musicTrack,
    offline: ctx.opts.offline,
  };
  try {
    ctx.audio = await (ctx.deps.audio ?? realAudioStage)(input);
  } catch (err) {
    if (err instanceof Error && err.name === "TtsUnavailableError") {
      ctx.exitCode = EXIT_CODES.voices;
      ctx.error = redactSecrets(err.message);
      log(ctx, `both voices failed (exit 13): ${ctx.error}`);
      return;
    }
    throw err;
  }
  if (!ctx.deps.audio || existsSync(path.join(ctx.outDir, "words.json"))) return;
  // Injected stages (tests) may not write words.json; keep the artifact set complete.
  await writeArtifact(ctx, "words.json", {
    provider: ctx.audio.provider,
    voice: ctx.audio.voice,
    rate: "n/a",
    words: ctx.audio.words,
  });
}
