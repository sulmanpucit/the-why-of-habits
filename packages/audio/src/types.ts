export interface WordTiming {
  text: string;
  startMs: number;
  endMs: number;
}

export interface TtsResult {
  audioPath: string;
  wordsPath: string;
  audioDurationMs: number;
  words: WordTiming[];
  provider: string;
  voice: string;
  rate: string;
}

/** Swap point for TTS engines (edge-tts now, Kokoro later) - D-06, D-07. */
export interface TtsProvider {
  readonly name: string;
  synthesize(input: { text: string; voice: string; rate: string; outDir: string }): Promise<TtsResult>;
}
