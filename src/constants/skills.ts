import type { SessionFormat, SkillLevel } from "@/generated/prisma/enums";

export const SKILL_LEVELS: SkillLevel[] = [
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
  "EXPERT",
];

export const LEVEL_LABEL: Record<SkillLevel, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  EXPERT: "Expert",
};

export const LEVEL_RANK: Record<SkillLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
  EXPERT: 4,
};

export const SESSION_FORMATS: SessionFormat[] = ["ONLINE", "IN_PERSON", "BOTH"];

export const FORMAT_LABEL: Record<SessionFormat, string> = {
  ONLINE: "Online",
  IN_PERSON: "In person",
  BOTH: "Online or in person",
};

export const SKILL_LEVEL_OPTIONS = SKILL_LEVELS.map((id) => ({
  id,
  label: LEVEL_LABEL[id],
}));
export const FORMAT_OPTIONS = SESSION_FORMATS.map((id) => ({
  id,
  label: FORMAT_LABEL[id],
}));
