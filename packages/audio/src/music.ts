import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { MusicManifestSchema, type MusicManifest, type MusicTrack } from "@pe/core";

export async function loadMusicManifest(dir: string): Promise<MusicManifest> {
  const raw = await readFile(path.join(dir, "licenses.json"), "utf8");
  return MusicManifestSchema.parse(JSON.parse(raw));
}

/** Resolve a track's file inside dir; the schema regex plus a containment check prevent path escape. */
export function resolveTrackPath(track: MusicTrack, dir: string): string {
  if (!/^[a-z0-9-]+\.mp3$/.test(track.file)) throw new Error(`invalid track file name: ${track.file}`);
  const base = path.resolve(dir);
  const full = path.resolve(base, track.file);
  if (path.dirname(full) !== base) throw new Error(`track path escapes music dir: ${track.file}`);
  return full;
}

export async function verifyTrackFile(track: MusicTrack, dir: string): Promise<boolean> {
  try {
    const buf = await readFile(resolveTrackPath(track, dir));
    return createHash("sha256").update(buf).digest("hex") === track.sha256;
  } catch {
    return false;
  }
}

const rank = (seed: string, id: string): string => createHash("sha256").update(`${seed}:${id}`).digest("hex");

/**
 * Seeded track choice (D-09): never blocked, never in the last `window` ids of `recent`
 * (recent is oldest-first); if all are recent, the least recently used. "generated" when none usable.
 */
export function pickTrack(
  manifest: MusicManifest,
  opts: { seed: string; recent: string[]; window?: number },
): string {
  const { seed, recent, window = 8 } = opts;
  const usable = manifest.tracks.filter((t) => !t.blocked);
  if (usable.length === 0) return "generated";
  const lastN = recent.slice(-window);
  const fresh = usable.filter((t) => !lastN.includes(t.id));
  const pool = fresh.length > 0 ? fresh : null;
  if (pool) return [...pool].sort((a, b) => rank(seed, a.id).localeCompare(rank(seed, b.id)))[0].id;
  // all recent: least recently used = earliest position in recent (or absent)
  const lastIdx = (id: string) => recent.lastIndexOf(id);
  return [...usable].sort((a, b) => lastIdx(a.id) - lastIdx(b.id) || rank(seed, a.id).localeCompare(rank(seed, b.id)))[0]
    .id;
}
