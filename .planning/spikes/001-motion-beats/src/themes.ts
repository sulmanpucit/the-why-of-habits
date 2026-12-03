import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadNunito } from "@remotion/google-fonts/Nunito";
import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadSpace } from "@remotion/google-fonts/SpaceGrotesk";

const montserrat = loadMontserrat("normal", { weights: ["800", "900"], subsets: ["latin"] });
const nunito = loadNunito("normal", { weights: ["800", "900"], subsets: ["latin"] });
const caveat = loadCaveat("normal", { weights: ["700"], subsets: ["latin"] });
const space = loadSpace("normal", { weights: ["500", "700"], subsets: ["latin"] });

export type Theme = {
  id: "bold" | "paper" | "neon";
  name: string;
  bgs: string[]; // per-beat backgrounds (bold rotates; others use bgs[0])
  ink: string; // outlines
  fill: string; // main shape fill
  card: string; // tile/card fill
  accent: string;
  accent2: string;
  label: string; // in-scene text
  sw: number; // stroke width (1000-unit viewBox)
  lucideSw: number;
  drawFrames: number; // how long a stroke takes to draw on
  popFrom: number; // starting scale of pops (1 = no pop)
  spring: { damping: number; mass?: number; stiffness?: number };
  captionFont: string;
  captionWeight: number;
  captionText: string;
  captionDim: string;
  captionShadow: string;
  labelFont: string;
  labelWeight: number;
  glow?: string;
};

export const THEMES: Record<Theme["id"], Theme> = {
  bold: {
    id: "bold",
    name: "Bold Pop",
    bgs: ["#F25F4C", "#2F5BEA", "#0F9D8A", "#7B4DDB", "#E8743B"],
    ink: "#1B1B2F",
    fill: "#FFFFFF",
    card: "rgba(255,255,255,0.18)",
    accent: "#FFD23F",
    accent2: "#1B1B2F",
    label: "#FFFFFF",
    sw: 16,
    lucideSw: 2.2,
    drawFrames: 9,
    popFrom: 0,
    spring: { damping: 9, stiffness: 160 },
    captionFont: montserrat.fontFamily,
    captionWeight: 900,
    captionText: "#FFFFFF",
    captionDim: "rgba(255,255,255,0.55)",
    captionShadow: "0 4px 0 rgba(27,27,47,0.55)",
    labelFont: montserrat.fontFamily,
    labelWeight: 900,
  },
  paper: {
    id: "paper",
    name: "Ink & Paper",
    bgs: ["#F3EDE2"],
    ink: "#23201C",
    fill: "#FFFFFF",
    card: "#FFFFFF",
    accent: "#E4572E",
    accent2: "#2E86AB",
    label: "#23201C",
    sw: 8,
    lucideSw: 1.3,
    drawFrames: 22,
    popFrom: 1,
    spring: { damping: 200 },
    captionFont: nunito.fontFamily,
    captionWeight: 900,
    captionText: "#23201C",
    captionDim: "#B4AB9C",
    captionShadow: "none",
    labelFont: caveat.fontFamily,
    labelWeight: 700,
  },
  neon: {
    id: "neon",
    name: "Midnight Glow",
    bgs: ["#0A0F24"],
    ink: "#7FE7FF",
    fill: "rgba(127,231,255,0.10)",
    card: "rgba(127,231,255,0.06)",
    accent: "#FF4FD8",
    accent2: "#B8FF5C",
    label: "#E8F7FF",
    sw: 7,
    lucideSw: 1.2,
    drawFrames: 15,
    popFrom: 0.85,
    spring: { damping: 18 },
    captionFont: space.fontFamily,
    captionWeight: 700,
    captionText: "#FFFFFF",
    captionDim: "#5D6894",
    captionShadow: "0 0 18px rgba(127,231,255,0.45)",
    labelFont: space.fontFamily,
    labelWeight: 700,
    glow: "drop-shadow(0 0 10px rgba(127,231,255,0.65))",
  },
};
