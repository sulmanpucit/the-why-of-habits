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
  model?: string;
  fallbackFrom?: string;
  fallbackReason?: string;
}

export interface TtsInput {
  text: string;
  voice: string;
  rate: string;
  outDir: string;
  /** Provider-specific model id (fal); ignored by edge. */
  model?: string;
  /** 0-1 (fal/ElevenLabs); ignored by edge. */
  stability?: number;
}

/** Swap point for TTS engines (ElevenLabs via fal primary, edge-tts fallback) - D-06, D-07. */
export interface TtsProvider {
  readonly name: string;
  synthesize(input: TtsInput): Promise<TtsResult>;
}
