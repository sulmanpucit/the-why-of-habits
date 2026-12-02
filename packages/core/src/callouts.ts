/**
 * Pure callout formatting. No Node/remotion imports (core is bundled by Remotion).
 * Deliberately avoids toLocaleString/Intl so output is identical across CI locales.
 */
export function formatCount(
  value: number,
  opts: { decimals?: number; prefix?: string; suffix?: string } = {},
): string {
  const fixed = value.toFixed(opts.decimals ?? 0);
  const [int, frac] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const num = frac !== undefined ? `${grouped}.${frac}` : grouped;
  return `${opts.prefix ?? ""}${num}${opts.suffix ?? ""}`;
}
