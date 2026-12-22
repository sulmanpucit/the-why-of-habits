/**
 * Sticker primitives, layered the way the owner's graffiti sticker is built:
 * white halo -> offset black hard shadow -> colour fill with a darker inner shade -> black outline
 * -> white gloss streak. No blur anywhere (no glow).
 */
import React, { useId } from "react";
import { POP, STROKE } from "./palette";
import { STICKER_FONT } from "./fonts";

const safeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, "");

export const StickerPath: React.FC<{
  d: string;
  fill: string;
  shade?: string;
  outline?: number;
  halo?: number;
  shadow?: boolean;
  /** Inner shade offset: the lit fill is shifted up-left, leaving a crescent of shade bottom-right. */
  shadeOffset?: [number, number];
  gloss?: string[];
  glossWidth?: number;
  haloColor?: string;
}> = ({
  d,
  fill,
  shade,
  outline = STROKE.outline,
  halo = STROKE.halo,
  shadow = true,
  shadeOffset = [-12, -16],
  gloss = [],
  glossWidth = 12,
  haloColor = POP.white,
}) => {
  const clip = `stk-${safeId(useId())}`;
  return (
    <g>
      {halo > 0 ? (
        <path d={d} fill={haloColor} stroke={haloColor} strokeWidth={(outline + halo) * 2} strokeLinejoin="round" />
      ) : null}
      {shadow ? (
        <path
          d={d}
          transform={`translate(${STROKE.shadowX} ${STROKE.shadowY})`}
          fill={POP.ink}
          stroke={POP.ink}
          strokeWidth={outline * 2}
          strokeLinejoin="round"
        />
      ) : null}
      <defs>
        <clipPath id={clip}>
          <path d={d} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <path d={d} fill={shade ?? fill} />
        {shade ? <path d={d} fill={fill} transform={`translate(${shadeOffset[0]} ${shadeOffset[1]})`} /> : null}
      </g>
      <path d={d} fill="none" stroke={POP.ink} strokeWidth={outline * 2} strokeLinejoin="round" />
      {gloss.map((g, i) => (
        <path
          key={i}
          d={g}
          fill="none"
          stroke={POP.white}
          strokeWidth={i === 0 ? glossWidth : glossWidth * 0.75}
          strokeLinecap="round"
          opacity={0.92}
        />
      ))}
    </g>
  );
};

/** Rounded-rectangle path (for SVG stickers). */
export const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ` +
  `H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;

/** CSS for an HTML box that reads as a sticker: outline, white halo, hard offset shadow. */
export const stickerBox = (
  fill: string,
  opts: { outline?: number; halo?: number; radius?: number; haloColor?: string; shadow?: [number, number] } = {},
): React.CSSProperties => {
  const o = opts.outline ?? STROKE.outline;
  const h = opts.halo ?? STROKE.halo;
  const [sx, sy] = opts.shadow ?? [STROKE.shadowX, STROKE.shadowY];
  return {
    background: fill,
    border: `${o}px solid ${POP.ink}`,
    borderRadius: opts.radius ?? 40,
    boxShadow: `${sx}px ${sy}px 0 ${o * 0.4}px ${POP.ink}, 0 0 0 ${h}px ${opts.haloColor ?? POP.white}`,
  };
};

/**
 * Bubble text with the sticker treatment: a thick white halo stroke behind a black outline
 * stroke behind the fill, plus a hard black drop. Rendered as two stacked spans so the halo
 * sits outside the outline.
 */
export const StickerText: React.FC<{
  children: string;
  size: number;
  color: string;
  outline?: number;
  halo?: number;
  drop?: number;
  weight?: number;
  style?: React.CSSProperties;
}> = ({ children, size, color, outline = size * 0.11, halo = size * 0.1, drop = size * 0.07, weight = 800, style }) => {
  const base: React.CSSProperties = {
    fontFamily: STICKER_FONT,
    fontWeight: weight,
    fontSize: size,
    lineHeight: 1,
    whiteSpace: "pre",
    paintOrder: "stroke fill",
  };
  return (
    <span style={{ position: "relative", display: "inline-block", ...style }}>
      <span
        aria-hidden
        style={{
          ...base,
          position: "absolute",
          left: 0,
          top: 0,
          color: POP.white,
          WebkitTextStroke: `${(outline + halo) * 2}px ${POP.white}`,
          textShadow: `${drop}px ${drop * 1.3}px 0 ${POP.ink}`,
        }}
      >
        {children}
      </span>
      <span style={{ ...base, position: "relative", color, WebkitTextStroke: `${outline * 2}px ${POP.ink}` }}>
        {children}
      </span>
    </span>
  );
};

/** Five-point star from the source sticker. */
export const STAR = "M0 -20 L5.9 -8.1 L19 -6.2 L9.5 3.1 L11.8 16.2 L0 10 L-11.8 16.2 L-9.5 3.1 L-19 -6.2 L-5.9 -8.1 Z";
