import { buildCaptionPages, restoreDisplayWords } from "./captionPages";
import type { PropBeat, Script, VideoProps, WordTiming } from "./schemas";
import { countWords, splitBeats } from "./text";

const countTokens = (s: string): number => s.split(/\s+/).filter(Boolean).length;

/** Pure: maps a script plus TTS word timings to Remotion props. No Node imports (bundled by Remotion). */
export function buildVideoProps(script: Script, words: WordTiming[], audioDurationMs: number): VideoProps {
  const scriptTokens = script.scenes.flatMap((sc) => sc.narration.split(/\s+/).filter(Boolean));
  const { texts } = restoreDisplayWords(scriptTokens, words);
  const captions = words.map((w, i) => ({
    text: i === 0 ? texts[i] : ` ${texts[i]}`,
    startMs: w.startMs,
    endMs: w.endMs,
    timestampMs: w.startMs,
    confidence: null,
  }));

  const lastIdx = words.length - 1;
  let cursor = 0;
  const scenes = script.scenes.map((scene) => {
    const n = Math.max(1, countTokens(scene.narration));
    const first = Math.min(cursor, lastIdx);
    const last = Math.min(cursor + n - 1, lastIdx);
    cursor += n;
    return {
      id: scene.id,
      icon: scene.icon,
      startMs: words[first]?.startMs ?? 0,
      endMs: words[last]?.endMs ?? audioDurationMs,
      ...(scene.callout ? { callout: scene.callout } : {}),
      ...(scene.sceneType ? { sceneType: scene.sceneType } : {}),
    };
  });

  const beats = script.scenes.some((sc) => sc.visuals) ? buildBeats(script, words, audioDurationMs) : undefined;

  return {
    seed: script.seed,
    accent: script.accent,
    fps: 30,
    tailMs: script.tailMs ?? 600,
    audioFile: "narration.mp3",
    audioDurationMs,
    title: script.title,
    ...(script.palette ? { palette: script.palette } : {}),
    ...(script.layout ? { layout: script.layout } : {}),
    ...(script.loop !== undefined ? { loop: script.loop } : {}),
    scenes,
    captions,
    captionPages: buildCaptionPages(captions),
    ...(beats ? { beats } : {}),
  };
}

/** One beat per splitBeats unit; a word cursor walks the TTS timings (same logic as scenes). */
function buildBeats(script: Script, words: WordTiming[], audioDurationMs: number): PropBeat[] {
  const lastIdx = words.length - 1;
  let cursor = 0;
  const out: PropBeat[] = [];
  for (const scene of script.scenes) {
    const units = splitBeats(scene.narration);
    units.forEach((text, k) => {
      const n = Math.max(1, countWords(text));
      const first = Math.min(cursor, lastIdx);
      const last = Math.min(cursor + n - 1, lastIdx);
      const visual = scene.visuals?.[k];
      if (visual) {
        out.push({
          id: `${scene.id}-u${k}`,
          sceneId: scene.id,
          text,
          startMs: out.length === 0 ? 0 : (words[first]?.startMs ?? 0),
          endMs: words[last]?.endMs ?? audioDurationMs,
          visual,
        });
      }
      cursor += n;
    });
  }
  return out;
}
