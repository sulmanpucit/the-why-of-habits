/** Pure WCAG contrast maths (R-8). No Node imports. */
const parse = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
const toHex = (n: number): string => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Composites fg over bg at alpha (CSS source-over, opaque bg). */
export function blendHex(fg: string, bg: string, alpha: number): string {
  const f = parse(fg);
  const b = parse(bg);
  return `#${[0, 1, 2].map((i) => toHex(f[i]! * alpha + b[i]! * (1 - alpha))).join("")}`;
}
