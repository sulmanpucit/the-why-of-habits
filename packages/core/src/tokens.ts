/** Brand tokens (D-03). Single source of truth for palette, type, and safe zones. */
export const BRAND = {
  ink: "#0E1116",
  surface: "#1A1F29",
  text: "#F7F4EC",
  muted: "#A9B0BC",
  /** Default accent only; the real accent is a prop. */
  accent: "#FFD23F",
  /** Dim grey for non-active caption words (2026-12-02 caption restyle). */
  captionDim: "#8C93A0",
  alternateAccents: ["#5EEAD4", "#FF7A59", "#A78BFA"],
} as const;

export const TYPE = {
  captionMax: 104,
  captionMin: 64,
  captionWeight: 900,
  captionLineHeight: 1.05,
  hookSize: 84,
  hookWeight: 800,
  bodySize: 44,
  bodyWeight: 500,
  displayFont: "Montserrat",
  bodyFont: "Inter",
} as const;

export const FRAME = { width: 1080, height: 1920, fps: 30 } as const;

/** Conservative union of YouTube Shorts UI overlays on a 1080x1920 frame. */
export const SAFE_ZONE = { top: 210, bottom: 320, left: 60, right: 120 } as const;

/**
 * Vertical bands on the 1080x1920 frame (usable x 60..960, y 210..1600 inside SAFE_ZONE):
 * - Upper third (210..640): captions, single line, 1-3 words per page.
 * - Middle third (640..1280): icon scene (ring 730..1190, centered at 960).
 * - Callout band (1240..1540): callouts (scenes 1+) or the hook title (scene 0 only).
 * Captions and callouts are overlay layers independent of the scene background.
 */
export const CAPTION_BOX = { centerX: 510, centerY: 420, maxWidth: 840, top: 210, bottom: 640 } as const;

/** Icon scene and hook layout (inside SAFE_ZONE). */
export const ICON_BOX = { centerX: 510, centerY: 960, size: 360 } as const;
/** Hook title shares the callout band; ScriptSchema forbids a callout on scenes[0]. */
export const HOOK_BOX = { top: 1240, maxWidth: 840 } as const;

export const CALLOUT_BOX = { centerX: 510, top: 1240, maxWidth: 840, maxHeight: 300 } as const;
export const CALLOUT_TYPE = {
  /** Kept <= 160: Skia GPU raster switches to distance-field text above ~162px, which is non-deterministic over WebGL (02-04). */
  countSize: 160,
  countWeight: 900,
  labelSize: 46,
  labelWeight: 700,
  pillSize: 52,
  pillWeight: 800,
  pillIconSize: 48,
} as const;

export const ICON_NAMES = [
  "Armchair",
  "Brain",
  "Users",
  "Eye",
  "Clock",
  "Smartphone",
  "Hand",
  "Home",
  "DoorOpen",
  "Lightbulb",
  "Heart",
  "MessageCircle",
  "Repeat",
  "Shield",
  "Sparkles",
  "Footprints",
  "Coffee",
  "Bell",
  "Target",
  "Puzzle",
] as const;
export type IconName = (typeof ICON_NAMES)[number];
