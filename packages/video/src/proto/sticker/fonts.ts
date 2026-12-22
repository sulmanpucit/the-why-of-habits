import { loadFont } from "@remotion/google-fonts/Baloo2";

/** Chunky rounded face for the Sticker Pop look (prototypes only). */
export const baloo = loadFont("normal", { weights: ["600", "800"], subsets: ["latin"] });
export const STICKER_FONT = baloo.fontFamily;
