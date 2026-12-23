/**
 * Layered puppet of the owner (quick 261222-vxy). Built from one AI base render plus same-framing
 * variants (fal nano-banana/edit), all 864x1184:
 *   body  = background-removed base, clipped below the neck
 *   head  = same image above the neck (feathered), rotated around the neck pivot
 *   face patches = eye / mouth / brow regions of the variants, feather-masked over the head
 * Every value is a pure function of the props, so frames render in any order.
 */
import React from "react";
import { Img, staticFile } from "remotion";

export const PUPPET_W = 864;
export const PUPPET_H = 1184;
export const PUPPET_DIR = "proto/sal";

/** measured on the base render (image px) */
export const RIG = {
  neck: { x: 432, y: 850 },
  eyes: [
    { x: 361, y: 510 },
    { x: 518, y: 512 },
  ],
  mouth: { x: 438, y: 688 },
  brows: { x: 440, y: 492 },
};

export type MouthShape = "rest" | "slight" | "open" | "oo" | "smile";

export interface PuppetPose {
  mouth: MouthShape;
  /** eyes closed (blink) */
  blink: boolean;
  /** 0..1 brows-up blend */
  brows: number;
  /** head roll in degrees */
  tilt: number;
  /** head nod: px down */
  nod: number;
  /** breathing phase 0..1 */
  breath: number;
}

export const puppetRest: PuppetPose = { mouth: "rest", blink: false, brows: 0, tilt: 0, nod: 0, breath: 0 };

const src = (n: string) => staticFile(`${PUPPET_DIR}/sal-${n}.png`);

const MOUTH_FILE: Record<Exclude<MouthShape, "rest">, string> = {
  slight: "mouth-slight",
  open: "mouth-open",
  oo: "mouth-oo",
  smile: "smile",
};

const mask = (cx: number, cy: number, rx: number, ry: number, inner = 58): React.CSSProperties => {
  const m = `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, #000 ${inner}%, transparent 100%)`;
  return { WebkitMaskImage: m, maskImage: m };
};

const fill: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: PUPPET_W, height: PUPPET_H };

const Patch: React.FC<{ name: string; style: React.CSSProperties; opacity?: number }> = ({ name, style, opacity = 1 }) =>
  opacity <= 0.001 ? null : <Img src={src(name)} style={{ ...fill, ...style, opacity }} />;

export const SalPuppet: React.FC<{ pose: PuppetPose }> = ({ pose }) => {
  const { x: px, y: py } = RIG.neck;
  const headMask = "linear-gradient(to bottom, #000 0, #000 836px, transparent 880px)";
  const breathe = 1 + 0.004 * Math.sin(pose.breath * Math.PI * 2);
  return (
    <div style={{ position: "relative", width: PUPPET_W, height: PUPPET_H }}>
      {/* body: below the neck, breathing from the bottom */}
      <div style={{ ...fill, transform: `scaleY(${breathe})`, transformOrigin: `50% 100%` }}>
        <Img src={src("cut")} style={{ ...fill, clipPath: `polygon(0 818px, ${PUPPET_W}px 818px, ${PUPPET_W}px ${PUPPET_H}px, 0 ${PUPPET_H}px)` }} />
      </div>
      {/* head with its face patches */}
      <div
        style={{
          ...fill,
          transform: `translateY(${pose.nod - (breathe - 1) * 300}px) rotate(${pose.tilt}deg)`,
          transformOrigin: `${px}px ${py}px`,
          WebkitMaskImage: headMask,
          maskImage: headMask,
        }}
      >
        <Img src={src("cut")} style={fill} />
        {/* the variants are opaque renders, so they only ever show inside the face */}
        <Patch name="brows-up" style={mask(RIG.brows.x, RIG.brows.y - 40, 200, 46, 45)} opacity={pose.brows} />
        {pose.blink && pose.brows < 0.05 ? (
          <>
            {RIG.eyes.map((e, i) => (
              <Patch key={i} name="eyes-closed" style={mask(e.x, e.y + 6, 70, 30, 50)} />
            ))}
          </>
        ) : null}
        {pose.mouth !== "rest" ? <Patch name={MOUTH_FILE[pose.mouth]} style={mask(RIG.mouth.x, RIG.mouth.y, 128, 86, 55)} /> : null}
      </div>
    </div>
  );
};
