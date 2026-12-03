import type React from "react";
import type { BeatType } from "@pe/core";
import type { BeatProps } from "../neon/prims";
import { CopyPair, CrossedOut, ObjectAction, Transform } from "./objects";
import { EyeBeat, IconPulse, KineticWord, NotificationBadge } from "./symbols";

/** Beat-type registry (D-03): the renderer draws exactly these types and nothing else. */
export const BEAT_COMPONENTS: Partial<{ [K in BeatType]: React.FC<BeatProps<K>> }> = {
  "object-action": ObjectAction,
  "crossed-out": CrossedOut,
  "copy-pair": CopyPair,
  transform: Transform,
  eye: EyeBeat,
  "kinetic-word": KineticWord,
  "icon-pulse": IconPulse,
  "notification-badge": NotificationBadge,
};
