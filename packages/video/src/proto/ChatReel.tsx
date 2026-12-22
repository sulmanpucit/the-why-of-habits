/**
 * Reel 2, "Text-message chat": a sticker phone tilted 2 degrees. Typing dots, then each message
 * springs in as it is voiced (Mia orange on the left, Leo blue on the right) with the active word
 * highlighted; reaction stickers land on bubbles; the thread scrolls up; and the ending ghosts.
 */
import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import { type Dialogue, FALLBACK, fontsReady, frameAt, loadDialogue, msAt, wordIndexAt, wrap } from "./data";
import { STICKER_FONT } from "./sticker/fonts";
import { CLAMP, popOut, squashPop } from "./sticker/motion";
import { Burst, Paper } from "./sticker/Paper";
import { POP, SPEAKER } from "./sticker/palette";
import { GhostSticker } from "./sticker/Ghost";
import { rrect, StickerPath, stickerBox } from "./sticker/Sticker";

const FONT = { fontSize: 50, fontWeight: 800 };
const ROW_H = 60;
const PAD_X = 30;
const PAD_Y = 16;
const MAX_TEXT_W = 520;
const GAP = 34;
const CHIP_H = 58;
const SEEN_H = 50;
const TYPING_LEAD_MS = 520;
const END_HOLD_MS = 1700;

const PHONE = { x: 108, y: 226, w: 864, h: 1440, r: 96, bezel: 26 } as const;
const SCREEN = { x: PHONE.x + PHONE.bezel, y: PHONE.y + PHONE.bezel, w: PHONE.w - PHONE.bezel * 2, h: PHONE.h - PHONE.bezel * 2 };
const HEADER_B = SCREEN.y + 146;
const VIEW_TOP = HEADER_B + 26;
const VIEW_BOTTOM = 1484;
const MSG_L = SCREEN.x + 34;
const MSG_R = SCREEN.x + SCREEN.w - 34;

interface Msg {
  line: number;
  rows: number[][];
  width: number;
  height: number;
  /** Content-space top of the bubble. */
  top: number;
  chip?: string;
  /** Scroll needed once this message (plus extras) is on screen. */
  scroll: number;
}

export interface ChatProps {
  data: Dialogue;
  msgs: Msg[];
  [key: string]: unknown;
}

export const chatDefaults: ChatProps = { data: FALLBACK, msgs: [] };

const SOURCES: Record<string, string> = { "2019": "LeFebvre et al., 2019", "2018": "Freedman et al., 2018" };

export const calcChat: CalculateMetadataFunction<ChatProps> = async () => {
  const data = await loadDialogue();
  const ok = await fontsReady();
  const msgs: Msg[] = [];
  let y = 0;
  data.lines.forEach((line, li) => {
    const tokens = line.words.map((w) => w.display);
    const { rows, widest } = ok
      ? wrap(tokens, FONT, MAX_TEXT_W)
      : { rows: [tokens.map((_, i) => i)], widest: MAX_TEXT_W };
    const height = rows.length * ROW_H + PAD_Y * 2 + 12;
    const year = line.card?.kicker.match(/\b(2018|2019)\b/)?.[1];
    const chip = year ? SOURCES[year] : undefined;
    const last = li === data.lines.length - 1;
    const bottom = y + height + (chip ? CHIP_H : 0) + (last ? SEEN_H + 150 : 0);
    msgs.push({
      line: li,
      rows,
      width: Math.ceil(widest),
      height,
      top: y,
      ...(chip ? { chip } : {}),
      scroll: Math.max(0, bottom - (VIEW_BOTTOM - VIEW_TOP)),
    });
    y = y + height + (chip ? CHIP_H : 0) + GAP;
  });
  return {
    durationInFrames: Math.ceil(((data.durationMs + END_HOLD_MS) / 1000) * data.fps),
    fps: data.fps,
    props: { data, msgs },
  };
};

// ---------------------------------------------------------------- small stickers

const MiniHead: React.FC<{ who: "mia" | "leo"; size: number; ghost?: number }> = ({ who, size, ghost = 0 }) => {
  const sw = SPEAKER[who];
  return (
    <svg viewBox="-60 -60 120 120" width={size} height={size} style={{ overflow: "visible" }}>
      <circle r={50} fill={POP.white} />
      <circle r={44} fill={sw.fill} stroke={POP.ink} strokeWidth={7} opacity={1 - ghost * 0.75} />
      <path d="M-26 -18 Q-20 -34 -4 -36" stroke={POP.white} strokeWidth={6} fill="none" strokeLinecap="round" />
      <ellipse cx={-13} cy={-2} rx={5.5} ry={8} fill={POP.ink} />
      <ellipse cx={13} cy={-2} rx={5.5} ry={8} fill={POP.ink} />
      {who === "leo" ? (
        <g fill="none" stroke={POP.ink} strokeWidth={4}>
          <circle cx={-13} cy={-1} r={13} />
          <circle cx={13} cy={-1} r={13} />
        </g>
      ) : (
        <g transform="translate(22 -38) rotate(-14)">
          <path d="M0 0 L-16 -10 L-16 10 Z M0 0 L16 -10 L16 10 Z" fill={POP.pink} stroke={POP.ink} strokeWidth={4} strokeLinejoin="round" />
        </g>
      )}
      <path d="M-11 16 Q0 25 11 16" stroke={POP.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
    </svg>
  );
};

/** 👀 drawn as two sticker eyeballs whose pupils dart sideways. */
const EyesSticker: React.FC<{ look: number }> = ({ look }) => (
  <svg viewBox="-80 -50 160 100" width={150} height={94} style={{ overflow: "visible" }}>
    {[-36, 36].map((x) => (
      <g key={x}>
        <ellipse cx={x} cy={0} rx={38} ry={44} fill={POP.white} stroke={POP.white} strokeWidth={22} />
        <ellipse cx={x + 5} cy={7} rx={34} ry={40} fill={POP.ink} />
        <ellipse cx={x} cy={0} rx={34} ry={40} fill={POP.white} stroke={POP.ink} strokeWidth={8} />
        <circle cx={x + look * 14} cy={6} r={15} fill={POP.ink} />
        <circle cx={x + look * 14 - 5} cy={0} r={5} fill={POP.white} />
      </g>
    ))}
  </svg>
);

const BangSticker: React.FC = () => (
  <div
    style={{
      fontFamily: STICKER_FONT,
      fontWeight: 800,
      fontSize: 70,
      lineHeight: 1,
      padding: "8px 22px 0",
      ...stickerBox(POP.pink, { radius: 30, outline: 7, halo: 8, shadow: [5, 7] }),
      color: POP.white,
      WebkitTextStroke: `10px ${POP.ink}`,
      paintOrder: "stroke fill",
    }}
  >
    ?!
  </div>
);

// ---------------------------------------------------------------- thread

const TypingDots: React.FC<{ who: "mia" | "leo"; at: number; end: number; frame: number; fps: number }> = ({
  who,
  at,
  end,
  frame,
  fps,
}) => {
  if (frame < at || frame >= end + 4) return null;
  const sw = SPEAKER[who];
  const p = squashPop(frame, at, fps, { damping: 10, stiffness: 240 });
  const out = popOut(frame, end - 2, 5);
  const left = who === "mia";
  return (
    <div
      style={{
        display: "flex",
        gap: 14,
        padding: "22px 30px",
        ...stickerBox(sw.fill, { radius: 40, outline: 7, halo: 0, shadow: [5, 7] }),
        borderBottomLeftRadius: left ? 10 : 40,
        borderBottomRightRadius: left ? 40 : 10,
        scale: `${p.sx * out} ${p.sy * out}`,
        transformOrigin: left ? "left bottom" : "right bottom",
      }}
    >
      {[0, 1, 2].map((i) => {
        const b = Math.sin(((frame - at) / 9) * Math.PI * 2 - i * 1.1);
        return (
          <div
            key={i}
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              background: POP.white,
              border: `4px solid ${POP.ink}`,
              translate: `0 ${-Math.max(0, b) * 12}px`,
            }}
          />
        );
      })}
    </div>
  );
};

const Message: React.FC<{ data: Dialogue; m: Msg; frame: number; fps: number; isLast: boolean }> = ({
  data,
  m,
  frame,
  fps,
  isLast,
}) => {
  const line = data.lines[m.line]!;
  const who = line.speaker;
  const sw = SPEAKER[who];
  const left = who === "mia";
  const at = frameAt(line.startMs - 150, fps);
  const typingAt = frameAt(line.startMs - TYPING_LEAD_MS, fps);
  const ms = msAt(frame, fps);
  const w = m.width + PAD_X * 2 + 14;
  const x = left ? MSG_L : MSG_R - w;

  if (frame < typingAt) return null;
  if (frame < at) {
    return (
      <div style={{ position: "absolute", top: m.top, left: left ? MSG_L : undefined, right: left ? undefined : 1080 - MSG_R }}>
        <TypingDots who={who} at={typingAt} end={at} frame={frame} fps={fps} />
      </div>
    );
  }
  const p = squashPop(frame, at, fps, { damping: 9, stiffness: 210, amount: 2 });
  const wi = wordIndexAt(line.words, ms);
  const voiced = ms <= line.endMs + 150;

  // reactions
  let reaction: React.ReactNode = null;
  if (m.line === 2 || m.line === 4 || m.line === 1) {
    const trigger =
      m.line === 2 ? line.words[2]! : m.line === 4 ? line.words[0]! : line.words[line.words.length - 1]!;
    const rf = frameAt(trigger.startMs, fps);
    if (frame >= rf) {
      const rp = squashPop(frame, rf, fps, { damping: 7, stiffness: 220, amount: 2.2 });
      const sticker =
        m.line === 2 ? (
          <EyesSticker look={Math.sin((frame - rf) / 7) > 0 ? -1 : 1} />
        ) : m.line === 4 ? (
          <BangSticker />
        ) : (
          <GhostSticker size={96} wobble={Math.sin((frame - rf) / 5)} />
        );
      reaction = (
        <div
          style={{
            position: "absolute",
            top: left ? m.height / 2 - 56 : -44,
            left: left ? w - 6 : -84,
            rotate: `${(left ? 12 : -12) + (1 - rp.s) * (left ? 40 : -40)}deg`,
            scale: `${rp.sx} ${rp.sy}`,
          }}
        >
          {sticker}
        </div>
      );
    }
  }

  return (
    <div style={{ position: "absolute", top: m.top, left: x, width: w }}>
      <div
        style={{
          position: "relative",
          height: m.height,
          ...stickerBox(sw.fill, { radius: 40, outline: 7, halo: 0, shadow: [6, 8] }),
          borderBottomLeftRadius: left ? 10 : 40,
          borderBottomRightRadius: left ? 40 : 10,
          backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.18) 0 ${PAD_Y + 6}px, rgba(255,255,255,0) ${PAD_Y + 7}px)`,
          padding: `${PAD_Y}px ${PAD_X}px`,
          boxSizing: "border-box",
          scale: `${p.sx} ${p.sy}`,
          rotate: `${(1 - p.s) * (left ? -6 : 6)}deg`,
          transformOrigin: left ? "left bottom" : "right bottom",
        }}
      >
        {/* gloss streak */}
        <div
          style={{
            position: "absolute",
            left: 16,
            top: 12,
            width: 36,
            height: 9,
            borderRadius: 5,
            background: POP.white,
            opacity: 0.85,
            rotate: "-14deg",
          }}
        />
        {m.rows.map((row, ri) => (
          <div
            key={ri}
            style={{
              height: ROW_H,
              display: "flex",
              alignItems: "center",
              gap: "0 0.26em",
              isolation: "isolate",
              fontFamily: STICKER_FONT,
              fontWeight: FONT.fontWeight,
              fontSize: FONT.fontSize,
              lineHeight: 1,
              whiteSpace: "pre",
              color: POP.white,
            }}
          >
            {row.map((idx) => {
              const word = line.words[idx]!;
              const active = voiced && idx === wi && ms <= word.endMs + 160;
              const spoken = !voiced || idx <= wi;
              const k = squashPop(frame, frameAt(word.startMs, fps), fps, { damping: 8, stiffness: 280 });
              return (
                <span key={idx} style={{ position: "relative", display: "inline-block" }}>
                  {active ? (
                    <span
                      style={{
                        position: "absolute",
                        inset: "2px -6px -2px",
                        borderRadius: 14,
                        zIndex: -1,
                        background: sw.shade,
                        border: `4px solid ${POP.ink}`,
                        scale: `${k.s}`,
                      }}
                    />
                  ) : null}
                  <span
                    style={{
                      position: "relative",
                      display: "inline-block",
                      opacity: spoken ? 1 : 0.5,
                      WebkitTextStroke: `7px ${POP.ink}`,
                      paintOrder: "stroke fill",
                      translate: `0 ${active ? -3 * k.s : 0}px`,
                      scale: active ? `${1 + 0.06 * k.s}` : undefined,
                    }}
                  >
                    {word.display}
                  </span>
                </span>
              );
            })}
          </div>
        ))}
        {reaction}
      </div>
      {m.chip ? <SourceChip text={m.chip} at={frameAt(line.endMs - 600, fps)} frame={frame} fps={fps} /> : null}
      {isLast ? <Seen at={frameAt(line.words[Math.max(0, line.words.length - 3)]!.startMs, fps)} frame={frame} fps={fps} /> : null}
    </div>
  );
};

const SourceChip: React.FC<{ text: string; at: number; frame: number; fps: number }> = ({ text, at, frame, fps }) => {
  if (frame < at) return null;
  const p = squashPop(frame, at, fps, { damping: 10, stiffness: 220 });
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
      <div
        style={{
          ...stickerBox(POP.lime, { radius: 22, outline: 5, halo: 0, shadow: [4, 5] }),
          padding: "2px 16px 0",
          fontFamily: STICKER_FONT,
          fontWeight: 800,
          fontSize: 27,
          color: POP.ink,
          scale: `${p.sx} ${p.sy}`,
          transformOrigin: "right top",
          whiteSpace: "pre",
        }}
      >
        {`SOURCE  ${text}`}
      </div>
    </div>
  );
};

const Seen: React.FC<{ at: number; frame: number; fps: number }> = ({ at, frame, fps }) => {
  if (frame < at) return null;
  const p = squashPop(frame, at, fps, { damping: 9, stiffness: 220 });
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginTop: 14 }}>
      <div
        style={{
          ...stickerBox(POP.pink, { radius: 22, outline: 5, halo: 0, shadow: [4, 5] }),
          padding: "2px 18px 0",
          fontFamily: STICKER_FONT,
          fontWeight: 800,
          fontSize: 30,
          color: POP.white,
          WebkitTextStroke: `6px ${POP.ink}`,
          paintOrder: "stroke fill",
          scale: `${p.sx} ${p.sy}`,
          transformOrigin: "left top",
          rotate: "-3deg",
        }}
      >
        Seen ✓✓
      </div>
    </div>
  );
};

/** Ending joke: Leo starts typing... then vanishes. */
const GhostedEnding: React.FC<{ data: Dialogue; msgs: Msg[]; scroll: number }> = ({ data, msgs, scroll }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lastMsg = msgs[msgs.length - 1];
  const last = data.lines[data.lines.length - 1];
  if (!lastMsg || !last) return null;
  const t0 = frameAt(last.endMs + 150, fps);
  const t1 = t0 + 22;
  const top = lastMsg.top + lastMsg.height + SEEN_H + 30;
  const ghostP = squashPop(frame, t1 + 2, fps, { damping: 7, stiffness: 200, amount: 2 });
  return (
    <div style={{ position: "absolute", left: 0, top: VIEW_TOP - scroll, width: 1080 }}>
      <div style={{ position: "absolute", top, right: 1080 - MSG_R }}>
        <TypingDots who="leo" at={t0} end={t1} frame={frame} fps={fps} />
      </div>
      {frame >= t1 + 2 ? (
        <div
          style={{
            position: "absolute",
            top: top - 30,
            right: 1080 - MSG_R + 10,
            scale: `${ghostP.sx} ${ghostP.sy}`,
            rotate: `${10 + Math.sin(frame / 6) * 6}deg`,
            translate: `0 ${Math.sin(frame / 8) * 8}px`,
            opacity: interpolate(frame, [t1 + 30, t1 + 44], [1, 0.25], CLAMP),
          }}
        >
          <GhostSticker size={130} wobble={Math.sin(frame / 4)} />
        </div>
      ) : null}
    </div>
  );
};

const Thread: React.FC<{ data: Dialogue; msgs: Msg[] }> = ({ data, msgs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  let scroll = 0;
  let prev = 0;
  for (const m of msgs) {
    const at = frameAt(data.lines[m.line]!.startMs - TYPING_LEAD_MS, fps);
    const s = spring({ frame: frame - at, fps, config: { damping: 15, stiffness: 120 } });
    scroll += (m.scroll - prev) * s;
    prev = m.scroll;
  }
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: VIEW_TOP,
        width: 1080,
        height: VIEW_BOTTOM - VIEW_TOP + 40,
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", left: 0, top: -scroll, width: 1080 }}>
        {msgs.map((m, i) => (
          <Message key={i} data={data} m={m} frame={frame} fps={fps} isLast={i === msgs.length - 1} />
        ))}
      </div>
      <div style={{ position: "absolute", inset: 0, top: -VIEW_TOP }}>
        <GhostedEnding data={data} msgs={msgs} scroll={scroll} />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- phone

const Header: React.FC<{ data: Dialogue }> = ({ data }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const last = data.lines[data.lines.length - 1];
  const ghostAt = last ? frameAt(last.endMs + 150, fps) + 24 : Infinity;
  const ghost = interpolate(frame, [ghostAt, ghostAt + 10], [0, 1], CLAMP);
  return (
    <div
      style={{
        position: "absolute",
        left: SCREEN.x,
        top: SCREEN.y,
        width: SCREEN.w,
        height: HEADER_B - SCREEN.y,
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "34px 40px 0",
        boxSizing: "border-box",
        borderBottom: `6px solid ${POP.ink}`,
        background: "#FFF1E3",
        borderTopLeftRadius: PHONE.r - PHONE.bezel,
        borderTopRightRadius: PHONE.r - PHONE.bezel,
      }}
    >
      <svg width={30} height={44} viewBox="0 0 30 44">
        <path d="M24 6 L8 22 L24 38" stroke={POP.ink} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div style={{ position: "relative", width: 150, height: 96 }}>
        <div style={{ position: "absolute", left: 0, top: 4 }}>
          <MiniHead who="mia" size={88} />
        </div>
        <div style={{ position: "absolute", left: 56, top: 4 }}>
          <MiniHead who="leo" size={88} ghost={ghost} />
        </div>
      </div>
      <div style={{ fontFamily: STICKER_FONT, lineHeight: 1.05 }}>
        <div style={{ fontWeight: 800, fontSize: 46, color: POP.ink }}>Mia & Leo</div>
        <div style={{ fontWeight: 800, fontSize: 30, color: ghost > 0.5 ? POP.pink : POP.limeDark, display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              background: ghost > 0.5 ? "#BDB3A6" : POP.lime,
              border: `4px solid ${POP.ink}`,
              display: "inline-block",
            }}
          />
          {ghost > 0.5 ? "Leo: last seen just now" : "both online"}
        </div>
      </div>
    </div>
  );
};

const InputBar: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: SCREEN.x + 30,
      width: SCREEN.w - 60,
      top: VIEW_BOTTOM + 30,
      height: 84,
      display: "flex",
      alignItems: "center",
      gap: 16,
    }}
  >
    <div
      style={{
        flex: 1,
        height: 72,
        ...stickerBox(POP.white, { radius: 36, outline: 6, halo: 0, shadow: [4, 6] }),
        display: "flex",
        alignItems: "center",
        padding: "4px 28px 0",
        boxSizing: "border-box",
        fontFamily: STICKER_FONT,
        fontWeight: 600,
        fontSize: 34,
        color: "#B8AC9C",
      }}
    >
      say goodbye...
    </div>
    <div
      style={{
        width: 72,
        height: 72,
        ...stickerBox(POP.lime, { radius: 36, outline: 6, halo: 0, shadow: [4, 6] }),
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={34} height={34} viewBox="0 0 34 34">
        <path d="M17 28 V7 M7 16 L17 6 L27 16" stroke={POP.ink} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  </div>
);

const Phone: React.FC<{ data: Dialogue; msgs: Msg[] }> = ({ data, msgs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = squashPop(frame, 0, fps, { damping: 11, stiffness: 120, mass: 0.9 });
  const enterY = (1 - Math.min(1, p.s)) * 900;
  const sway = Math.sin(frame / 55) * 0.35;
  return (
    <AbsoluteFill
      style={{
        translate: `0 ${enterY}px`,
        rotate: `${2 + sway + (1 - p.s) * 8}deg`,
        scale: `${p.sx} ${p.sy}`,
        transformOrigin: "540px 1500px",
      }}
    >
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <StickerPath
          d={rrect(PHONE.x, PHONE.y, PHONE.w, PHONE.h, PHONE.r)}
          fill={POP.pink}
          shade={POP.pinkDark}
          outline={12}
          halo={14}
          shadeOffset={[-14, -18]}
          gloss={[
            `M${PHONE.x + 14} ${PHONE.y + 260} Q${PHONE.x + 12} ${PHONE.y + 40} ${PHONE.x + 150} ${PHONE.y + 12}`,
            `M${PHONE.x + 13} ${PHONE.y + 320} L${PHONE.x + 13} ${PHONE.y + 330}`,
          ]}
          glossWidth={11}
        />
        <path
          d={rrect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, PHONE.r - PHONE.bezel)}
          fill="#FFFDF8"
          stroke={POP.ink}
          strokeWidth={8}
        />
        {/* side buttons */}
        <path d={`M${PHONE.x + PHONE.w + 8} ${PHONE.y + 300} v110`} stroke={POP.ink} strokeWidth={14} strokeLinecap="round" />
      </svg>
      <Header data={data} />
      <Thread data={data} msgs={msgs} />
      <InputBar />
    </AbsoluteFill>
  );
};

export const ChatReel: React.FC<ChatProps> = ({ data, msgs }) => {
  const { fps } = useVideoConfig();
  const last = data.lines[data.lines.length - 1];
  return (
    <AbsoluteFill>
      <Audio src={staticFile("proto/ghosting/dialogue.m4a")} />
      <Paper
        seed="chat"
        anchors={[
          { x: 70, y: 260, r: 50, color: POP.orange },
          { x: 1010, y: 520, r: 44, color: POP.blue },
          { x: 50, y: 980, r: 36, color: POP.lime },
          { x: 1040, y: 1250, r: 50, color: POP.lime },
          { x: 90, y: 1740, r: 52, color: POP.blue },
          { x: 980, y: 1780, r: 40, color: POP.pink },
        ]}
      />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <Burst x={540} y={900} at={4} seed="chat-open" radius={560} colors={[POP.lime, POP.pink, POP.blue, POP.orange]} />
      </svg>
      <Phone data={data} msgs={msgs} />
      {last ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <Burst x={830} y={1420} at={frameAt(last.endMs + 150, fps) + 24} seed="chat-close" radius={170} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
