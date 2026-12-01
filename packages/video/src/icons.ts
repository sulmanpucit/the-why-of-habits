import {
  Armchair,
  Bell,
  Brain,
  Clock,
  Coffee,
  DoorOpen,
  Eye,
  Footprints,
  Hand,
  Heart,
  Home,
  Lightbulb,
  MessageCircle,
  Puzzle,
  Repeat,
  Shield,
  Smartphone,
  Sparkles,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { IconName } from "@pe/core";

/** Whitelist: icon names come from ICON_NAMES in @pe/core; no dynamic lookup by arbitrary string. */
export const ICONS: Record<IconName, LucideIcon> = {
  Armchair,
  Brain,
  Users,
  Eye,
  Clock,
  Smartphone,
  Hand,
  Home,
  DoorOpen,
  Lightbulb,
  Heart,
  MessageCircle,
  Repeat,
  Shield,
  Sparkles,
  Footprints,
  Coffee,
  Bell,
  Target,
  Puzzle,
};

export const getIcon = (name: string): LucideIcon =>
  Object.prototype.hasOwnProperty.call(ICONS, name) ? ICONS[name as IconName] : Brain;
