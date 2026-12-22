import React from "react";
import { POP } from "./palette";
import { StickerPath } from "./Sticker";

/** Little sheet ghost sticker; `wobble` (-1..1) ripples its hem. */
export const GhostSticker: React.FC<{ size: number; wobble: number }> = ({ size, wobble }) => (
  <svg viewBox="-70 -80 140 160" width={size} height={(size * 160) / 140} style={{ overflow: "visible" }}>
    <StickerPath
      d={`M-48 50 V-20 C-48 -74 48 -74 48 -20 V50 Q36 ${36 + wobble * 8} 24 50 Q12 ${64 - wobble * 8} 0 50 Q-12 ${
        36 + wobble * 8
      } -24 50 Q-36 ${64 - wobble * 8} -48 50 Z`}
      fill={POP.white}
      shade={"#E4DDF2"}
      outline={7}
      halo={8}
      shadeOffset={[-8, -8]}
      gloss={["M-32 -22 Q-30 -44 -12 -50"]}
      glossWidth={8}
    />
    <ellipse cx={-16} cy={-12} rx={8} ry={12} fill={POP.ink} />
    <ellipse cx={16} cy={-12} rx={8} ry={12} fill={POP.ink} />
    <ellipse cx={0} cy={16} rx={9} ry={11} fill={POP.ink} />
  </svg>
);
