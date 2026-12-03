/** Prints graph recommendations for one seeded user: `pnpm tsx scripts/check-recommendations.ts aarav@campus.dev` */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  buildGraph,
  type GraphUser,
  rankMatches,
  suggestSkills,
} from "../src/lib/recommendation/graph";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const email = process.argv[2] ?? "aarav@campus.dev";
  const users = await prisma.user.findMany({
    where: { onboardedAt: { not: null } },
    select: {
      id: true,
      name: true,
      email: true,
      offers: { select: { skillId: true, level: true, format: true } },
      wants: {
        select: { skillId: true, currentLevel: true, targetLevel: true },
      },
    },
  });
  const skills = new Map(
    (await prisma.skill.findMany()).map((s) => [s.id, s.name]),
  );
  const me = users.find((u) => u.email === email);
  if (!me) throw new Error(`No user ${email}`);
  const graph = buildGraph(users as unknown as GraphUser[], []);
  const names = new Map(users.map((u) => [u.id, u.name]));
  console.log(`Matches for ${me.name}:`);
  for (const m of rankMatches(graph, me.id, new Map(), new Set(), 5)) {
    console.log(
      ` ${m.score.toFixed(3)} ${m.kind.padEnd(7)} ${names.get(m.userId)} | teaches: ${m.teaches.map((t) => skills.get(t.skillId)).join(", ") || "-"} | wants mine: ${m.learnsFromMe.map((s) => skills.get(s)).join(", ") || "-"} | graph ${m.graphScore.toFixed(2)}`,
    );
  }
  console.log(
    "Skill suggestions:",
    suggestSkills(graph, me.id)
      .map((s) => `${skills.get(s.skillId)} (because ${skills.get(s.because)})`)
      .join("; "),
  );
}
main().finally(() => prisma.$disconnect());
