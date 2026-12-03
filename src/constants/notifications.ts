import { Bell01, CalendarCheck01, Flag01, Lock03, MessageSquare02, Star01, Tag01, Users01 } from "@untitledui/icons";
import type { FC } from "react";

type Tone = "brand" | "success" | "warning" | "error" | "gray";

/** Icon + tone per notification family (the part of `type` before the dot). */
export const NOTIFICATION_STYLE: Record<string, { icon: FC<{ className?: string }>; tone: Tone }> = {
  request: { icon: CalendarCheck01, tone: "brand" },
  chat: { icon: MessageSquare02, tone: "gray" },
  feedback: { icon: Star01, tone: "warning" },
  contact: { icon: Lock03, tone: "success" },
  collab: { icon: Users01, tone: "brand" },
  skill: { icon: Tag01, tone: "gray" },
  report: { icon: Flag01, tone: "error" },
};

export const notificationStyle = (type: string) => NOTIFICATION_STYLE[type.split(".")[0]] ?? { icon: Bell01, tone: "gray" as Tone };

export const TONE_CLASS: Record<Tone, string> = {
  brand: "bg-brand-secondary text-fg-brand-primary",
  success: "bg-success-secondary text-fg-success-primary",
  warning: "bg-warning-secondary text-fg-warning-primary",
  error: "bg-error-secondary text-fg-error-primary",
  gray: "bg-secondary text-fg-quaternary",
};
