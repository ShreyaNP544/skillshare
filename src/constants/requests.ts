import type { RequestStatus } from "@/generated/prisma/enums";

export const STATUS_LABEL: Record<RequestStatus, string> = {
  REQUESTED: "Requested",
  ACCEPTED: "Accepted",
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
  NO_SHOW: "No-show",
};

export const STATUS_COLOR = {
  REQUESTED: "warning",
  ACCEPTED: "blue",
  SCHEDULED: "brand",
  COMPLETED: "success",
  DECLINED: "gray",
  CANCELLED: "gray",
  EXPIRED: "gray",
  NO_SHOW: "error",
} as const satisfies Record<RequestStatus, string>;

/** Statuses that hold a slot (one per slot, enforced by a partial unique index). */
export const BOOKED_STATUSES: RequestStatus[] = [
  "ACCEPTED",
  "SCHEDULED",
  "COMPLETED",
  "NO_SHOW",
];
/** Statuses that still occupy a person's time. */
export const ACTIVE_STATUSES: RequestStatus[] = [
  "REQUESTED",
  "ACCEPTED",
  "SCHEDULED",
];
/** Statuses where contact sharing is allowed. */
export const CONTACT_STATUSES: RequestStatus[] = [
  "ACCEPTED",
  "SCHEDULED",
  "COMPLETED",
];

export const MAX_PENDING_OUTGOING = 5;
export const MAX_DAILY_REQUESTS_TO_SAME_PERSON = 3;
export const AUTO_COMPLETE_HOURS = 48;
export const FEEDBACK_WINDOW_DAYS = 7;
export const LATE_CANCEL_HOURS = 2;

export const FEEDBACK_TAGS = [
  "Clear explanations",
  "Patient",
  "Well prepared",
  "Punctual",
  "Engaged",
  "Friendly",
] as const;
