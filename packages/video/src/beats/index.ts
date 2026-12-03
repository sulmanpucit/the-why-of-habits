import type React from "react";
import type { BeatType } from "@pe/core";
import type { BeatProps } from "../neon/prims";
import { ChainReaction, Counter, GridFill, ProgressBar, Timeline, ToggleSwitch } from "./data";
import { ClosingRing, CopyPair, CrossedOut, ObjectAction, PeopleGroup, Transform } from "./objects";
import { EyeBeat, IconPulse, KineticWord, NotificationBadge } from "./symbols";

/** Beat-type registry (D-03): the renderer draws exactly these 16 types and nothing else. */
export const BEAT_COMPONENTS: { [K in BeatType]: React.FC<BeatProps<K>> } = {
  "object-action": ObjectAction,
  "crossed-out": CrossedOut,
  eye: EyeBeat,
  "kinetic-word": KineticWord,
  counter: Counter,
  "chain-reaction": ChainReaction,
  "people-group": PeopleGroup,
  "copy-pair": CopyPair,
  "grid-fill": GridFill,
  "icon-pulse": IconPulse,
  "closing-ring": ClosingRing,
  "progress-bar": ProgressBar,
  "notification-badge": NotificationBadge,
  transform: Transform,
  timeline: Timeline,
  "toggle-switch": ToggleSwitch,
};
