/**
 * Neon layout (inside SAFE_ZONE x 60..960, y 210..1600).
 * Captions keep the upper-third band (CAPTION_BOX, y 210..640); beats draw in BEAT_BOX below it,
 * an SVG with viewBox 0 0 1000 1000 scaled to `size` px (x 60..960, y 680..1580).
 */
export const BEAT_BOX = { left: 60, top: 680, size: 900 } as const;

/** Beat viewBox edge length (all beat geometry is authored in these units). */
export const VB = 1000;

/** Frames a beat overlaps the next one (cross-fade window). */
export const OVER = 10;

/** Beat 0 starts this many frames before frame 0, so frame 0 already shows a partly drawn hook. */
export const PREROLL = 8;

/** Ground line used by grounded subjects (chairs, tables, figures, dominoes). */
export const FLOOR = 790;
