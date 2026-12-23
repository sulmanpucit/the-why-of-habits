/** Nora's wardrobe: hair, glasses and outfit presets. A reel picks one per video (seeded). */
export type HairStyle = "bob" | "long" | "bun" | "ponytail" | "curly" | "pixie" | "braid" | "wavy";
export type TopStyle = "cardigan" | "blazer" | "turtleneck" | "stripes" | "shirt" | "hoodie" | "scarf" | "sweater";

export interface Look {
  id: string;
  hairStyle: HairStyle;
  hair: string;
  brows: string;
  glasses: "round" | "rect" | "cateye";
  frames: string;
  earrings: boolean;
  top: { style: TopStyle; main: string; inner: string; accent: string };
}

export const LOOKS: Look[] = [
  { id: "bob-cardigan", hairStyle: "bob", hair: "#5B3A29", brows: "#4A2E22", glasses: "round", frames: "#3B2A22", earrings: true, top: { style: "cardigan", main: "#C98B4A", inner: "#F3E6D3", accent: "#B7793C" } },
  { id: "bun-turtleneck", hairStyle: "bun", hair: "#2E2320", brows: "#2A1F1B", glasses: "rect", frames: "#1F1F24", earrings: false, top: { style: "turtleneck", main: "#3F5E58", inner: "#3F5E58", accent: "#33504A" } },
  { id: "wavy-stripes", hairStyle: "wavy", hair: "#8A4B2C", brows: "#6A3A22", glasses: "cateye", frames: "#7A2E3A", earrings: true, top: { style: "stripes", main: "#F2EBDD", inner: "#F2EBDD", accent: "#2F4E7A" } },
  { id: "ponytail-shirt", hairStyle: "ponytail", hair: "#3A2A22", brows: "#33241D", glasses: "round", frames: "#B88A3E", earrings: false, top: { style: "shirt", main: "#7FA3C9", inner: "#7FA3C9", accent: "#5E85AE" } },
  { id: "curly-sweater", hairStyle: "curly", hair: "#2B1D18", brows: "#24180F", glasses: "rect", frames: "#C0533A", earrings: true, top: { style: "sweater", main: "#D9A441", inner: "#D9A441", accent: "#B8862D" } },
  { id: "pixie-blazer", hairStyle: "pixie", hair: "#6B6058", brows: "#4F463F", glasses: "cateye", frames: "#2A2A30", earrings: true, top: { style: "blazer", main: "#2F3A52", inner: "#EDE4D6", accent: "#26304A" } },
  { id: "braid-hoodie", hairStyle: "braid", hair: "#A0643A", brows: "#7E4C2A", glasses: "round", frames: "#4A5A3A", earrings: false, top: { style: "hoodie", main: "#8C9C7A", inner: "#EFE9DC", accent: "#7A8A68" } },
  { id: "long-scarf", hairStyle: "long", hair: "#1F1A18", brows: "#1B1614", glasses: "rect", frames: "#8A5A3A", earrings: true, top: { style: "scarf", main: "#5A4A6A", inner: "#5A4A6A", accent: "#C8504A" } },
  { id: "bob-turtleneck", hairStyle: "bob", hair: "#B07A48", brows: "#8A5A34", glasses: "rect", frames: "#2B2B2B", earrings: false, top: { style: "turtleneck", main: "#B5524A", inner: "#B5524A", accent: "#9A443D" } },
  { id: "bun-cardigan", hairStyle: "bun", hair: "#7A4A30", brows: "#5E3824", glasses: "cateye", frames: "#2E4A5A", earrings: true, top: { style: "cardigan", main: "#6E8FA8", inner: "#F6EFE3", accent: "#5E7E96" } },
  { id: "wavy-shirt", hairStyle: "wavy", hair: "#3B2B25", brows: "#30231E", glasses: "round", frames: "#C9A14A", earrings: true, top: { style: "shirt", main: "#E8DCC4", inner: "#E8DCC4", accent: "#BFAF92" } },
  { id: "ponytail-stripes", hairStyle: "ponytail", hair: "#8C5A3A", brows: "#6E442A", glasses: "rect", frames: "#3A2E4A", earrings: false, top: { style: "stripes", main: "#2E3B4E", inner: "#2E3B4E", accent: "#E9E2D2" } },
  { id: "curly-scarf", hairStyle: "curly", hair: "#4A2E22", brows: "#3A2218", glasses: "cateye", frames: "#5A2A2A", earrings: true, top: { style: "scarf", main: "#C9B79A", inner: "#C9B79A", accent: "#3F6A5A" } },
  { id: "pixie-hoodie", hairStyle: "pixie", hair: "#2A2220", brows: "#221A18", glasses: "round", frames: "#7A7A80", earrings: true, top: { style: "hoodie", main: "#C77D63", inner: "#F2E7DA", accent: "#B06A52" } },
  { id: "long-blazer", hairStyle: "long", hair: "#9A6A44", brows: "#76502F", glasses: "rect", frames: "#2A2420", earrings: true, top: { style: "blazer", main: "#8A6A4A", inner: "#F0E6D8", accent: "#76583C" } },
];
