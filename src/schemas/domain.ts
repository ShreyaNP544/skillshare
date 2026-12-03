import { z } from "zod";
import { REPORT_REASONS } from "@/constants/app";
import { FEEDBACK_TAGS } from "@/constants/requests";
import { MAX_RECURRING_WEEKS } from "@/constants/slots";

const id = z.string().min(1).max(40);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((v) => (v ? v : null))
  .refine(
    (v) => !v || /^https?:\/\/\S+$/.test(v),
    "Enter a full URL starting with https://",
  );

export const levelSchema = z.enum([
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
  "EXPERT",
]);
export const formatSchema = z.enum(["ONLINE", "IN_PERSON", "BOTH"]);

// ── Profile ──
export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9_]{3,24}$/,
      "3–24 characters: letters, numbers, underscores",
    ),
  department: optionalText(80),
  year: z.coerce.number().int().min(1).max(6).optional().nullable(),
  bio: optionalText(500),
  avatarUrl: optionalUrl,
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
});

export const contactSchema = z.object({
  phone: optionalText(30),
  whatsapp: optionalText(30),
});

// ── Skills ──
export const offerSchema = z.object({
  skillId: id,
  level: levelSchema,
  format: formatSchema,
  description: optionalText(300),
  proofUrl: optionalUrl,
});

export const wantSchema = z
  .object({
    skillId: id,
    currentLevel: levelSchema,
    targetLevel: levelSchema,
    note: optionalText(300),
  })
  .refine(
    (v) =>
      levelSchema.options.indexOf(v.targetLevel) >
      levelSchema.options.indexOf(v.currentLevel),
    {
      path: ["targetLevel"],
      message: "Target level must be above your current level",
    },
  );

export const suggestSkillSchema = z.object({
  name: z.string().trim().min(2, "Enter a skill name").max(50),
  categoryId: id,
});

// ── Slots ──
export const slotSchema = z
  .object({
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    format: formatSchema,
    location: optionalText(120),
    offerId: z.string().max(40).optional().nullable(),
    repeatWeeks: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_RECURRING_WEEKS)
      .default(1),
  })
  .refine((v) => v.endsAt > v.startsAt, {
    path: ["endsAt"],
    message: "End time must be after the start time",
  });

// ── Requests ──
export const createRequestSchema = z.object({
  slotId: id,
  skillId: id,
  swapSkillId: z.string().max(40).optional().nullable(),
  message: z
    .string()
    .trim()
    .min(10, "Tell them a bit about what you want to learn (10+ characters)")
    .max(1000),
});

export const reasonSchema = z.object({
  requestId: id,
  reason: optionalText(300),
});
export const requiredReasonSchema = z.object({
  requestId: id,
  reason: z.string().trim().min(3, "Give a short reason").max(300),
});
export const meetingSchema = z.object({
  requestId: id,
  meetingDetails: z
    .string()
    .trim()
    .min(3, "Add a meeting link or a place")
    .max(300),
});
export const messageSchema = z.object({
  requestId: id,
  body: z.string().trim().min(1).max(2000),
});

export const feedbackSchema = z.object({
  requestId: id,
  rating: z.coerce.number().int().min(1, "Pick a rating").max(5),
  comment: optionalText(1000),
  tags: z.array(z.enum(FEEDBACK_TAGS)).max(FEEDBACK_TAGS.length).default([]),
});

// ── Projects ──
export const projectSchema = z.object({
  title: z.string().trim().min(4, "Give it a title").max(100),
  description: z
    .string()
    .trim()
    .min(20, "Describe the project (20+ characters)")
    .max(3000),
  teamSize: z.coerce.number().int().min(2).max(20),
  skillIds: z.array(id).min(1, "Pick at least one skill").max(10),
  status: z.enum(["RECRUITING", "IN_PROGRESS", "DONE"]).default("RECRUITING"),
});

export const collabSchema = z.object({
  projectId: id,
  pitch: z
    .string()
    .trim()
    .min(10, "Write a short pitch (10+ characters)")
    .max(1000),
});

// ── Safety ──
export const reportSchema = z.object({
  targetType: z.enum(["USER", "SKILL_OFFER", "PROJECT", "FEEDBACK"]),
  targetId: id,
  reason: z.enum(REPORT_REASONS as [string, ...string[]]),
  details: optionalText(1000),
});

// ── Admin ──
export const resolveReportSchema = z.object({
  reportId: id,
  status: z.enum(["RESOLVED", "DISMISSED"]),
  resolution: z.string().trim().min(3, "Add a short note").max(500),
  hideTarget: z.boolean().default(false),
  suspendUser: z.boolean().default(false),
});

export const skillAdminSchema = z.object({
  name: z.string().trim().min(2).max(50),
  categoryId: id,
});

export const domainsSchema = z.object({
  domains: z.array(
    z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, "Enter domains like college.edu"),
  ),
});

export type OfferInput = z.input<typeof offerSchema>;
export type WantInput = z.input<typeof wantSchema>;
export type SlotInput = z.input<typeof slotSchema>;
export type ProfileInput = z.input<typeof profileSchema>;
export type ProjectInput = z.input<typeof projectSchema>;
export type FeedbackInput = z.input<typeof feedbackSchema>;
export type CreateRequestInput = z.input<typeof createRequestSchema>;
export type ReportInput = z.input<typeof reportSchema>;
