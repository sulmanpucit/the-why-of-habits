/** Brand tokens (D-03). Single source of truth for palette, type, and safe zones. */
export const BRAND = {
  ink: "#0E1116",
  surface: "#1A1F29",
  text: "#F7F4EC",
  muted: "#A9B0BC",
  /** Default accent only; the real accent is a prop. */
  accent: "#FFD23F",
  alternateAccents: ["#5EEAD4", "#FF7A59", "#A78BFA"],
} as const;

export const TYPE = {
  captionMax: 104,
  captionMin: 64,
  captionWeight: 900,
  captionLineHeight: 1.05,
  captionStroke: 6,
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

export const CAPTION_BOX = { centerX: 510, centerY: 1240, maxWidth: 840, maxBottom: 1600 } as const;

/** Icon scene and hook layout (inside SAFE_ZONE). */
export const ICON_BOX = { centerX: 510, centerY: 800, size: 360 } as const;
export const HOOK_BOX = { top: 330, maxWidth: 840 } as const;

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
