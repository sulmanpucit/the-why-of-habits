import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  detectSilences,
  generateBed,
  loadMusicManifest,
  mixNarrationWithMusic,
  pickTrack,
  probeDurationMs,
  resolveTrackPath,
  shiftWords,
  snapWordStarts,
  trimLeadingSilence,
  validateSync,
  verifyTrackFile,
} from "@pe/audio";
import { ScriptSchema, WordsFileSchema } from "@pe/core";
import { parseArgs } from "../args";

const MUSIC_DIR = path.resolve(process.cwd(), "assets/music");

export async function run(args: string[]): Promise<void> {
  const a = parseArgs(args);
  if (!a.dir || !a["out-dir"]) {
    throw new Error("Usage: mix --dir <dir> --out-dir <dir> [--seed s] [--track id|generated] [--recent id1,id2]");
  }
  const dir = path.resolve(a.dir);
  const outDir = path.resolve(a["out-dir"]);
  await mkdir(outDir, { recursive: true });

  const script = ScriptSchema.parse(JSON.parse(await readFile(path.join(dir, "script.json"), "utf8")));
  const wordsFile = WordsFileSchema.parse(JSON.parse(await readFile(path.join(dir, "words.json"), "utf8")));
  const narration = path.join(dir, "narration.mp3");
  const scriptTokenCount = script.scenes
    .map((s) => s.narration)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

  // trim leading silence, shift timings, re-detect, snap, validate
  const rawMs = await probeDurationMs(narration);
  const lead = await detectSilences(narration, { audioDurationMs: rawMs });
  const trimmed = path.join(outDir, "narration.trimmed.mp3");
  const { trimmedMs } = await trimLeadingSilence(narration, trimmed, lead);
  const shifted = shiftWords(wordsFile.words, -trimmedMs);
  const durationMs = await probeDurationMs(trimmed);
  const silences = await detectSilences(trimmed, { audioDurationMs: durationMs });
  const { words, snapped } = snapWordStarts(shifted, silences);
  const sync = validateSync(words, { scriptTokenCount, audioDurationMs: durationMs, silences });

  await writeFile(path.join(outDir, "words.snapped.json"), JSON.stringify({ ...wordsFile, words }, null, 2));
  await writeFile(path.join(outDir, "sync.json"), JSON.stringify({ ok: sync.ok, snapped, trimmedMs, issues: sync.issues }, null, 2));
  if (!sync.ok) {
    console.error(`mix: sync check FAILED\n - ${sync.issues.join("\n - ")}`);
    process.exit(1);
  }

  // choose music
  const seed = a.seed ?? script.seed;
  let track = a.track;
  const manifest = await loadMusicManifest(MUSIC_DIR);
  if (!track) {
    const recent = (a.recent ?? "").split(",").filter(Boolean);
    track = pickTrack(manifest, { seed, recent });
  }
  let musicPath: string;
  if (track === "generated") {
    musicPath = path.join(outDir, "bed.wav");
    await generateBed(musicPath, { seed, durationSec: durationMs / 1000 + 2 });
  } else {
    const t = manifest.tracks.find((x) => x.id === track);
    if (!t) throw new Error(`unknown track id: ${track}`);
    if (!(await verifyTrackFile(t, MUSIC_DIR))) throw new Error("music file hash mismatch");
    musicPath = resolveTrackPath(t, MUSIC_DIR);
  }

  const mix = await mixNarrationWithMusic({
    narrationPath: trimmed,
    musicPath,
    outPath: path.join(outDir, "mix.m4a"),
    seed,
  });
  const summary = {
    track,
    integratedLufs: mix.integratedLufs,
    truePeakDb: mix.truePeakDb,
    durationMs: mix.durationMs,
  };
  await writeFile(path.join(outDir, "mix.json"), JSON.stringify(summary, null, 2));
  console.log(
    `mix: ${mix.outPath} track=${track} snapped=${snapped} trimmed=${trimmedMs}ms ` +
      `${mix.integratedLufs} LUFS ${mix.truePeakDb} dBTP ${mix.durationMs}ms`,
  );
}
