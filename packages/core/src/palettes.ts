import { blendHex, relativeLuminance } from "./contrast";
import type { PaletteId } from "./plan";

/** Clay palette (D-04). Each palette owns its caption scrim so captions stay readable (R-8). */
export type Palette = {
  id: PaletteId;
  mood: "warm-pastel" | "dark-moody" | "fresh" | "dusk";
  bg: string;
  sky: string;
  ground: string;
  floor: string;
  clay: { primary: string; secondary: string; tertiary: string; figure: string; highlight: string };
  accent: string;
  alternateAccents: string[];
  captionText: string;
  captionDim: string;
  scrim: { color: string; maxOpacity: number; heightPx: number };
  calloutInk: string;
};

const INK = "#0E1116";

export const PALETTES: Record<PaletteId, Palette> = {
  "warm-pastel": {
    id: "warm-pastel",
    mood: "warm-pastel",
    bg: "#F6D9C4",
    sky: "#FFF1E0",
    ground: "#E8B79B",
    floor: "#F2C9AE",
    clay: { primary: "#F2A488", secondary: "#F7C98B", tertiary: "#C98A7A", figure: "#FBE3CB", highlight: "#FFD9B0" },
    accent: "#FFD23F",
    alternateAccents: ["#5EEAD4", "#FF7A59"],
    captionText: "#F7F4EC",
    captionDim: "#C4B8AE",
    scrim: { color: "#2B1E1A", maxOpacity: 0.86, heightPx: 700 },
    calloutInk: INK,
  },
  "dark-moody": {
    id: "dark-moody",
    mood: "dark-moody",
    bg: "#1B2233",
    sky: "#6A7AA0",
    ground: "#141824",
    floor: "#232B40",
    clay: { primary: "#5C7BB0", secondary: "#B07A9A", tertiary: "#7A8FA8", figure: "#C9D3E6", highlight: "#E4B87A" },
    accent: "#FFD23F",
    alternateAccents: ["#5EEAD4", "#A78BFA"],
    captionText: "#F7F4EC",
    captionDim: "#9AA3B5",
    scrim: { color: "#0B0F1A", maxOpacity: 0.72, heightPx: 700 },
    calloutInk: INK,
  },
  "sage-cream": {
    id: "sage-cream",
    mood: "fresh",
    bg: "#DDE6D0",
    sky: "#F3EFD9",
    ground: "#A9BC9A",
    floor: "#CBD8BA",
    clay: { primary: "#8FB08A", secondary: "#E8C98F", tertiary: "#C9A27F", figure: "#F3E8D2", highlight: "#F6DDA8" },
    accent: "#FFD23F",
    alternateAccents: ["#5EEAD4", "#FF7A59"],
    captionText: "#F7F4EC",
    captionDim: "#C0C9BB",
    scrim: { color: "#1F2B22", maxOpacity: 0.84, heightPx: 700 },
    calloutInk: INK,
  },
  "dusk-blue": {
    id: "dusk-blue",
    mood: "dusk",
    bg: "#2E3A59",
    sky: "#8A98C4",
    ground: "#1A2038",
    floor: "#3A4768",
    clay: { primary: "#7F95CC", secondary: "#E39A8A", tertiary: "#9C86C4", figure: "#D8DEF2", highlight: "#F2C48A" },
    accent: "#FFD23F",
    alternateAccents: ["#5EEAD4", "#FF7A59"],
    captionText: "#F7F4EC",
    captionDim: "#A3ACC4",
    scrim: { color: "#101830", maxOpacity: 0.72, heightPx: 700 },
    calloutInk: INK,
  },
};

export function getPalette(id: PaletteId): Palette {
  return PALETTES[id];
}

/** Lightest of bg and all clay colours: the worst background a caption can sit over. */
export function lightestBackdrop(p: Palette): string {
  return [p.bg, ...Object.values(p.clay)].reduce((a, b) => (relativeLuminance(b) > relativeLuminance(a) ? b : a));
}

/** Worst-case effective scrim colour at full opacity over the lightest backdrop. */
export function effectiveScrim(p: Palette): string {
  return blendHex(p.scrim.color, lightestBackdrop(p), p.scrim.maxOpacity);
}
