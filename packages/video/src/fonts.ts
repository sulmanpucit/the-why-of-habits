import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";

/** Exported so calculateMetadata (plan 02-10) can wait for it before measuring flat-path captions. */
export const montserrat = loadMontserrat("normal", { weights: ["800", "900"], subsets: ["latin"] });
const inter = loadInter("normal", { weights: ["500", "600"], subsets: ["latin"] });

export const DISPLAY_FONT = montserrat.fontFamily;
export const BODY_FONT = inter.fontFamily;

/**
 * Neon path (D-01 revised): Space Grotesk 500/700. loadFont blocks rendering until loaded;
 * plan 02-10 can `await neonFont.waitUntilDone()` before measuring caption text.
 */
export const neonFont = loadSpaceGrotesk("normal", { weights: ["500", "700"], subsets: ["latin"] });
export const NEON_FONT = neonFont.fontFamily;
