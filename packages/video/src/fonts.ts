import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";

const montserrat = loadMontserrat("normal", { weights: ["800", "900"], subsets: ["latin"] });
const inter = loadInter("normal", { weights: ["500", "600"], subsets: ["latin"] });

export const DISPLAY_FONT = montserrat.fontFamily;
export const BODY_FONT = inter.fontFamily;
