/** "Sticker Pop" palette, lifted from the owner's smarterwithsalman-2027 graffiti sticker. */
export const POP = {
  paper: "#FFF9F0",
  paperDot: "#F1E6D6",
  ink: "#111111",
  white: "#FFFFFF",
  blue: "#1E9BEA",
  blueDark: "#0B6FB8",
  orange: "#FF8A1F",
  orangeDark: "#D9620A",
  lime: "#7ED321",
  limeDark: "#4E9A10",
  pink: "#F0147C",
  pinkDark: "#B00A5A",
  mouth: "#3A0B1E",
  tongue: "#FF6FA8",
} as const;

export type Swatch = { fill: string; shade: string };

export const SWATCH: Record<"blue" | "orange" | "lime" | "pink", Swatch> = {
  blue: { fill: POP.blue, shade: POP.blueDark },
  orange: { fill: POP.orange, shade: POP.orangeDark },
  lime: { fill: POP.lime, shade: POP.limeDark },
  pink: { fill: POP.pink, shade: POP.pinkDark },
};

export const SPEAKER = {
  mia: { name: "MIA", role: "asks", ...SWATCH.orange },
  leo: { name: "LEO", role: "explains", ...SWATCH.blue },
} as const;

/** Outline / halo / hard-shadow sizes shared by every sticker (px at 1080 wide). */
export const STROKE = { outline: 10, halo: 11, shadowX: 9, shadowY: 13 } as const;
