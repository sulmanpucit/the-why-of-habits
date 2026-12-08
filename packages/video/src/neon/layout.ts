/**
 * Neon layout (inside SAFE_ZONE x 60..960, y 210..1600).
 * Captions keep the upper-third band (CAPTION_BOX, y 210..640); beats draw in BEAT_BOX below it,
 * an SVG with viewBox 0 0 1000 1000 scaled to `size` px (x 60..960, y 680..1580).
 */
export const BEAT_BOX = { left: 60, top: 680, size: 900 } as const;

/**
 * Horizontal centre of all neon content (beats and captions): x 510, not 540, so content stays
 * clear of the YouTube Shorts action buttons on the right. The background grid puts a vertical
 * line exactly here so content reads as centred on the grid (owner review 2026-12-08).
 */
export const CONTENT_CX = BEAT_BOX.left + BEAT_BOX.size / 2;

/** Beat viewBox edge length (all beat geometry is authored in these units). */
export const VB = 1000;

/** Frames a beat overlaps the next one (cross-fade window). */
export const OVER = 10;

/** Beat 0 starts this many frames before frame 0, so frame 0 already shows a partly drawn hook. */
export const PREROLL = 8;

/**
 * Extra lead for beat 0's drawing only (its BeatFrame motion is unaffected): at frame 0 the hook
 * content is PREROLL + HOOK_LEAD frames in, so the draw-on (15 frames plus stagger) is complete.
 */
export const HOOK_LEAD = 16;

/** Ground line used by grounded subjects (chairs, tables, figures, dominoes). */
export const FLOOR = 790;
