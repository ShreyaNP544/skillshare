import type { SkillOption } from "@/components/app/skill-select";

type CatalogueLike = { name: string; skills: { id: string; name: string }[] }[];

/** Flattens the grouped catalogue (+ the user's pending suggestions) into picker options. */
export function toSkillOptions(
  catalogue: CatalogueLike,
  pending: { id: string; name: string }[] = [],
): SkillOption[] {
  return [
    ...catalogue.flatMap((c) =>
      c.skills.map((s) => ({ id: s.id, name: s.name, category: c.name })),
    ),
    ...pending.map((p) => ({ id: p.id, name: p.name, pending: true })),
  ];
}
