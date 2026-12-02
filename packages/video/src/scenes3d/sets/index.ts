import type React from "react";
import type { SceneType } from "@pe/core";
import type { SetProps } from "../ClayStage";
import { TableChair } from "./TableChair";
import { PhoneDesk } from "./PhoneDesk";

/** Registry of built clay sets. Remaining scene types fall back to the flat IconScene (D-01); plan 02-07 adds them. */
export const SET_COMPONENTS: Partial<Record<SceneType, React.FC<SetProps>>> = {
  "table-chair": TableChair,
  "phone-desk": PhoneDesk,
};

/** Plain list mirroring SET_COMPONENTS keys so pure tests do not need to load React. */
export const SET_IDS: SceneType[] = ["table-chair", "phone-desk"];

export const hasClaySet = (type: SceneType | undefined): boolean => type !== undefined && SET_IDS.includes(type);
