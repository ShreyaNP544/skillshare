import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import type { SessionFormat, SkillLevel } from "../src/generated/prisma/enums";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\w\s+#.-]/g, "")
    .trim()
    .replace(/[\s.]+/g, "-");
const avatar = (name: string) => `https://www.untitledui.com/images/avatars/${name}?fm=webp&q=80`;
const HOUR = 3600_000;

const CATALOGUE: Record<string, string[]> = {
  Programming: ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Python", "Java", "C++", "SQL", "Git", "Data Structures", "Machine Learning", "Docker", "Flutter"],
  Design: ["UI Design", "UX Research", "Figma", "Graphic Design", "Video Editing", "3D Modelling", "Photography"],
  Mathematics: ["Calculus", "Linear Algebra", "Statistics", "Discrete Mathematics", "Probability"],
  "Business & Career": ["Public Speaking", "Resume Writing", "Interview Prep", "Excel", "Marketing", "Product Management"],
  Languages: ["English Writing", "Spanish", "French", "German", "Japanese"],
  Music: ["Guitar", "Piano", "Singing", "Music Production"],
};

type Demo = {
  username: string;
  name: string;
  photo: string;
  department: string;
  year: number;
  bio: string;
  offers: [string, SkillLevel, SessionFormat, string?][];
  wants: [string, SkillLevel, SkillLevel][];
};

const DEMO: Demo[] = [
  {
    username: "aarav",
    name: "Aarav Mehta",
    photo: "drew-cano",
    department: "Computer Science",
    year: 3,
    bio: "Full-stack developer. I teach React by building small apps together, so bring an idea.",
    offers: [
      ["React", "ADVANCED", "BOTH", "Hooks, state management, and structuring real projects."],
      ["JavaScript", "EXPERT", "ONLINE", "From closures to async/await, at your pace."],
      ["Next.js", "ADVANCED", "ONLINE"],
    ],
    wants: [
      ["UI Design", "BEGINNER", "INTERMEDIATE"],
      ["Public Speaking", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "diya",
    name: "Diya Sharma",
    photo: "lana-steiner",
    department: "Design",
    year: 2,
    bio: "Product designer and Figma nerd. I want to finally ship the things I design.",
    offers: [
      ["UI Design", "ADVANCED", "BOTH", "Layout, type and colour for apps that feel calm."],
      ["Figma", "EXPERT", "ONLINE", "Auto layout, components and variables."],
      ["UX Research", "INTERMEDIATE", "IN_PERSON"],
    ],
    wants: [
      ["React", "BEGINNER", "INTERMEDIATE"],
      ["JavaScript", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "kabir",
    name: "Kabir Rao",
    photo: "orlando-diggs",
    department: "Mathematics",
    year: 4,
    bio: "TA for Calculus II. Happy to help before exams, whiteboard sessions in the library.",
    offers: [
      ["Calculus", "EXPERT", "IN_PERSON", "Limits to multivariable, with lots of worked problems."],
      ["Linear Algebra", "ADVANCED", "BOTH"],
      ["Statistics", "ADVANCED", "ONLINE"],
    ],
    wants: [
      ["Python", "BEGINNER", "INTERMEDIATE"],
      ["Machine Learning", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "meera",
    name: "Meera Iyer",
    photo: "candice-wu",
    department: "Computer Science",
    year: 4,
    bio: "ML research intern. Python all day, and learning guitar on weekends.",
    offers: [
      ["Python", "EXPERT", "ONLINE", "Clean Python, notebooks, and data wrangling."],
      ["Machine Learning", "ADVANCED", "ONLINE", "Intuition first, then the maths."],
      ["Statistics", "INTERMEDIATE", "ONLINE"],
    ],
    wants: [
      ["Calculus", "INTERMEDIATE", "ADVANCED"],
      ["Guitar", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "rohan",
    name: "Rohan Gupta",
    photo: "zahir-mays",
    department: "Business",
    year: 2,
    bio: "Debate club president. I help people sound confident in interviews and on stage.",
    offers: [
      ["Public Speaking", "EXPERT", "IN_PERSON", "Structure, pacing, and handling nerves."],
      ["Interview Prep", "ADVANCED", "BOTH"],
      ["Resume Writing", "ADVANCED", "ONLINE"],
    ],
    wants: [
      ["Excel", "BEGINNER", "ADVANCED"],
      ["SQL", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "sara",
    name: "Sara Khan",
    photo: "sienna-hewitt",
    department: "Other",
    year: 1,
    bio: "Guitarist for eight years. Learning to code so I can build music tools.",
    offers: [
      ["Guitar", "EXPERT", "IN_PERSON", "Chords, rhythm and your first full song."],
      ["Music Production", "ADVANCED", "BOTH"],
    ],
    wants: [
      ["Python", "BEGINNER", "INTERMEDIATE"],
      ["JavaScript", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "vikram",
    name: "Vikram Singh",
    photo: "koray-okumus",
    department: "Information Technology",
    year: 3,
    bio: "Backend and databases. Ask me anything about SQL, Docker or spreadsheets.",
    offers: [
      ["SQL", "EXPERT", "ONLINE", "Joins, indexes and query plans that make sense."],
      ["Node.js", "ADVANCED", "ONLINE"],
      ["Docker", "ADVANCED", "ONLINE"],
      ["Excel", "ADVANCED", "BOTH"],
    ],
    wants: [
      ["React", "BEGINNER", "ADVANCED"],
      ["Interview Prep", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "ananya",
    name: "Ananya Bose",
    photo: "natali-craig",
    department: "Design",
    year: 3,
    bio: "Photographer and video editor for the campus magazine.",
    offers: [
      ["Photography", "EXPERT", "IN_PERSON", "Composition and light, using whatever camera you have."],
      ["Video Editing", "ADVANCED", "BOTH"],
      ["Graphic Design", "INTERMEDIATE", "ONLINE"],
    ],
    wants: [
      ["Figma", "BEGINNER", "INTERMEDIATE"],
      ["Marketing", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "arjun",
    name: "Arjun Nair",
    photo: "joshua-wilson",
    department: "Computer Science",
    year: 2,
    bio: "Competitive programmer. DSA is my favourite puzzle.",
    offers: [
      ["Data Structures", "EXPERT", "ONLINE", "Patterns for interviews and contests."],
      ["C++", "ADVANCED", "ONLINE"],
      ["Java", "ADVANCED", "BOTH"],
    ],
    wants: [
      ["Machine Learning", "BEGINNER", "INTERMEDIATE"],
      ["Public Speaking", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "isha",
    name: "Isha Kapoor",
    photo: "kate-morrison",
    department: "Business",
    year: 4,
    bio: "Product management intern. I love turning fuzzy ideas into roadmaps.",
    offers: [
      ["Product Management", "ADVANCED", "BOTH", "PRDs, prioritisation and user interviews."],
      ["Marketing", "ADVANCED", "ONLINE"],
      ["Excel", "INTERMEDIATE", "ONLINE"],
    ],
    wants: [
      ["SQL", "BEGINNER", "INTERMEDIATE"],
      ["UI Design", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "dev",
    name: "Dev Malhotra",
    photo: "alec-whitten",
    department: "Electronics",
    year: 3,
    bio: "Flutter apps and IoT side projects. Always building something.",
    offers: [
      ["Flutter", "ADVANCED", "ONLINE", "Ship your first cross-platform app."],
      ["Git", "ADVANCED", "ONLINE"],
      ["TypeScript", "INTERMEDIATE", "ONLINE"],
    ],
    wants: [
      ["UX Research", "BEGINNER", "INTERMEDIATE"],
      ["Docker", "BEGINNER", "INTERMEDIATE"],
    ],
  },
  {
    username: "priya",
    name: "Priya Menon",
    photo: "ava-wright",
    department: "Mathematics",
    year: 2,
    bio: "Pianist and probability enthusiast. Teaching keeps me sharp.",
    offers: [
      ["Piano", "ADVANCED", "IN_PERSON", "Reading music and playing the songs you love."],
      ["Probability", "ADVANCED", "BOTH"],
      ["Spanish", "INTERMEDIATE", "ONLINE"],
    ],
    wants: [
      ["Python", "BEGINNER", "INTERMEDIATE"],
      ["Photography", "BEGINNER", "INTERMEDIATE"],
    ],
  },
];

/** Past sessions that already happened, so ratings, badges and the graph have history. */
const HISTORY: { teacher: string; learner: string; skill: string; daysAgo: number; ratings: [number, number]; comment: string; tags: string[] }[] = [
  { teacher: "aarav", learner: "diya", skill: "React", daysAgo: 12, ratings: [5, 5], comment: "Explained hooks with a tiny app we built together. Super clear.", tags: ["Clear explanations", "Patient"] },
  { teacher: "diya", learner: "aarav", skill: "UI Design", daysAgo: 10, ratings: [5, 5], comment: "Gave me a simple system for spacing and type. My side project looks 10x better.", tags: ["Well prepared", "Friendly"] },
  { teacher: "meera", learner: "kabir", skill: "Python", daysAgo: 9, ratings: [5, 4], comment: "Great pace, and she shared her notebook afterwards.", tags: ["Clear explanations"] },
  { teacher: "kabir", learner: "meera", skill: "Calculus", daysAgo: 8, ratings: [5, 5], comment: "Worked through every problem I was stuck on before the midterm.", tags: ["Patient", "Well prepared"] },
  { teacher: "rohan", learner: "arjun", skill: "Public Speaking", daysAgo: 6, ratings: [4, 5], comment: "Practical tips I used in my presentation the next day.", tags: ["Engaged"] },
  { teacher: "vikram", learner: "rohan", skill: "SQL", daysAgo: 5, ratings: [5, 5], comment: "Joins finally make sense.", tags: ["Clear explanations", "Punctual"] },
  { teacher: "aarav", learner: "vikram", skill: "React", daysAgo: 4, ratings: [5, 4], comment: "Helped me debug my first component tree.", tags: ["Patient"] },
  { teacher: "sara", learner: "meera", skill: "Guitar", daysAgo: 3, ratings: [5, 5], comment: "Learned three chords and a full song in one hour!", tags: ["Friendly", "Engaged"] },
];

async function main() {
  // 1. Skill catalogue
  const skillIds = new Map<string, string>();
  for (const [category, skills] of Object.entries(CATALOGUE)) {
    const cat = await prisma.skillCategory.upsert({ where: { slug: slug(category) }, create: { name: category, slug: slug(category) }, update: {} });
    for (const name of skills) {
      const s = await prisma.skill.upsert({ where: { slug: slug(name) }, create: { name, slug: slug(name), categoryId: cat.id }, update: {} });
      skillIds.set(name, s.id);
    }
  }
  const sid = (name: string) => {
    const id = skillIds.get(name);
    if (!id) throw new Error(`Unknown skill ${name}`);
    return id;
  };

  // 2. Admin
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@campus.dev").toLowerCase();
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      name: "Campus Admin",
      username: "admin",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD ?? "Admin@12345", 12),
      emailVerifiedAt: new Date(),
      onboardedAt: new Date(),
      avatarUrl: avatar("phoenix-baker"),
    },
    update: { role: "ADMIN", avatarUrl: avatar("phoenix-baker") },
  });

  // 3. Demo students with photos, skills and open slots over the next few days
  const passwordHash = await bcrypt.hash("Student@123", 12);
  const base = new Date();
  base.setMinutes(0, 0, 0);
  const userIds = new Map<string, string>();
  for (const [i, d] of DEMO.entries()) {
    const profile = { name: d.name, department: d.department, year: d.year, bio: d.bio, avatarUrl: avatar(d.photo) };
    const user = await prisma.user.upsert({
      where: { email: `${d.username}@campus.dev` },
      create: {
        ...profile,
        email: `${d.username}@campus.dev`,
        username: d.username,
        passwordHash,
        emailVerifiedAt: new Date(),
        onboardedAt: new Date(),
        phone: `+91 98765 4${String(i).padStart(4, "0")}`,
      },
      update: profile,
    });
    userIds.set(d.username, user.id);
    for (const [skill, level, format, description] of d.offers) {
      await prisma.userSkillOffer.upsert({
        where: { userId_skillId: { userId: user.id, skillId: sid(skill) } },
        create: { userId: user.id, skillId: sid(skill), level, format, description },
        update: { level, format, description },
      });
    }
    for (const [skill, currentLevel, targetLevel] of d.wants) {
      await prisma.userSkillWant.upsert({
        where: { userId_skillId: { userId: user.id, skillId: sid(skill) } },
        create: { userId: user.id, skillId: sid(skill), currentLevel, targetLevel },
        update: {},
      });
    }
    const upcoming = await prisma.slot.count({ where: { ownerId: user.id, startsAt: { gt: new Date() } } });
    if (!upcoming) {
      const inPerson = d.offers[0][2] === "IN_PERSON";
      for (let day = 1; day <= 4; day++) {
        const startsAt = new Date(base.getTime() + (day * 24 + 3 + (i % 5)) * HOUR);
        await prisma.slot.create({
          data: { ownerId: user.id, startsAt, endsAt: new Date(startsAt.getTime() + HOUR), format: inPerson ? "IN_PERSON" : "ONLINE", location: inPerson ? "Central Library, 2nd floor" : null },
        });
      }
    }
  }

  // 4. Completed sessions with feedback from both sides
  for (const h of HISTORY) {
    const ownerId = userIds.get(h.teacher);
    const requesterId = userIds.get(h.learner);
    if (!ownerId || !requesterId) continue;
    const exists = await prisma.sessionRequest.count({ where: { ownerId, requesterId, skillId: sid(h.skill), status: "COMPLETED" } });
    if (exists) continue;
    const startsAt = new Date(base.getTime() - h.daysAgo * 24 * HOUR);
    const endsAt = new Date(startsAt.getTime() + HOUR);
    const slot = await prisma.slot.create({ data: { ownerId, startsAt, endsAt, format: "ONLINE", status: "BOOKED" } });
    await prisma.sessionRequest.create({
      data: {
        slotId: slot.id,
        ownerId,
        requesterId,
        skillId: sid(h.skill),
        status: "COMPLETED",
        message: `Hi! I'd love help getting started with ${h.skill}.`,
        meetingDetails: "https://meet.google.com/demo-session",
        startsAt,
        endsAt,
        completedAt: endsAt,
        events: {
          create: [
            { actorId: requesterId, toStatus: "REQUESTED", createdAt: new Date(startsAt.getTime() - 48 * HOUR) },
            { actorId: ownerId, fromStatus: "REQUESTED", toStatus: "ACCEPTED", createdAt: new Date(startsAt.getTime() - 40 * HOUR) },
            { actorId: ownerId, fromStatus: "ACCEPTED", toStatus: "SCHEDULED", note: "Meeting details confirmed", createdAt: new Date(startsAt.getTime() - 39 * HOUR) },
            { actorId: requesterId, fromStatus: "SCHEDULED", toStatus: "COMPLETED", note: "Both participants confirmed", createdAt: endsAt },
          ],
        },
        feedback: {
          create: [
            { authorId: requesterId, subjectId: ownerId, rating: h.ratings[0], comment: h.comment, tags: h.tags, createdAt: endsAt },
            { authorId: ownerId, subjectId: requesterId, rating: h.ratings[1], comment: "Came prepared with good questions.", tags: ["Engaged"], createdAt: endsAt },
          ],
        },
      },
    });
  }

  // 5. A few projects looking for collaborators
  const PROJECTS = [
    { owner: "dev", title: "Campus lost & found app", description: "A Flutter app where students post and claim lost items, with photo matching. Looking for a designer and a backend dev to ship it before the fest.", skills: ["Flutter", "UI Design", "Node.js"], teamSize: 4 },
    { owner: "isha", title: "Placement prep dashboard", description: "Track interview prep, mock interviews and resume versions in one place. Need someone strong in SQL and someone who enjoys data viz.", skills: ["SQL", "React", "Product Management"], teamSize: 3 },
    { owner: "ananya", title: "Short film for the culture fest", description: "A 5-minute documentary about late-night campus life. We need an editor, a sound person and anyone who can make a great poster.", skills: ["Video Editing", "Music Production", "Graphic Design"], teamSize: 5 },
  ];
  for (const p of PROJECTS) {
    const ownerId = userIds.get(p.owner);
    if (!ownerId || (await prisma.project.count({ where: { ownerId, title: p.title } }))) continue;
    await prisma.project.create({
      data: { ownerId, title: p.title, description: p.description, teamSize: p.teamSize, skills: { create: p.skills.map((s) => ({ skillId: sid(s) })) } },
    });
  }

  // 6. Live activity for the demo account (aarav): an upcoming session, a request to answer, notifications
  const aarav = userIds.get("aarav");
  const rohan = userIds.get("rohan");
  const sara = userIds.get("sara");
  if (aarav && rohan && sara && !(await prisma.sessionRequest.count({ where: { requesterId: aarav, ownerId: rohan, status: "SCHEDULED" } }))) {
    const rohanSlot = await prisma.slot.findFirst({ where: { ownerId: rohan, status: "OPEN", startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } });
    if (rohanSlot) {
      await prisma.slot.update({ where: { id: rohanSlot.id }, data: { status: "BOOKED" } });
      const r = await prisma.sessionRequest.create({
        data: {
          slotId: rohanSlot.id,
          ownerId: rohan,
          requesterId: aarav,
          skillId: sid("Public Speaking"),
          status: "SCHEDULED",
          message: "I have a project demo next week and I freeze up when presenting. Could we practise?",
          meetingDetails: rohanSlot.location ?? "https://meet.google.com/xyz-prep-talk",
          startsAt: rohanSlot.startsAt,
          endsAt: rohanSlot.endsAt,
          events: {
            create: [
              { actorId: aarav, toStatus: "REQUESTED" },
              { actorId: rohan, fromStatus: "REQUESTED", toStatus: "ACCEPTED" },
              { actorId: rohan, fromStatus: "ACCEPTED", toStatus: "SCHEDULED", note: "Meeting details confirmed" },
            ],
          },
          messages: {
            create: [
              { senderId: rohan, body: "Happy to help! Bring your slides and we'll do two run-throughs." },
              { senderId: aarav, body: "Perfect, thanks Rohan. See you then." },
            ],
          },
        },
      });
      const aaravSlot = await prisma.slot.findFirst({ where: { ownerId: aarav, status: "OPEN", startsAt: { gt: new Date() } }, orderBy: { startsAt: "desc" } });
      const pending = aaravSlot
        ? await prisma.sessionRequest.create({
            data: {
              slotId: aaravSlot.id,
              ownerId: aarav,
              requesterId: sara,
              skillId: sid("JavaScript"),
              type: "SWAP",
              swapSkillId: sid("Music Production"),
              message: "I'm building a small web metronome and keep getting stuck on async code. Happy to teach you some music production in return!",
              startsAt: aaravSlot.startsAt,
              endsAt: aaravSlot.endsAt,
              events: { create: [{ actorId: sara, toStatus: "REQUESTED" }] },
            },
          })
        : null;
      await prisma.notification.createMany({
        data: [
          ...(pending ? [{ userId: aarav, type: "request.new", title: "Sara Khan requested a skill swap: JavaScript", body: "I'm building a small web metronome and keep getting stuck on async code…", link: `/requests/${pending.id}` }] : []),
          { userId: aarav, type: "request.scheduled", title: "Session scheduled: Public Speaking", body: "Rohan confirmed the meeting details.", link: `/requests/${r.id}`, createdAt: new Date(Date.now() - 3 * HOUR) },
          { userId: aarav, type: "chat.message", title: "New message from Rohan Gupta", link: `/requests/${r.id}`, createdAt: new Date(Date.now() - 2 * HOUR) },
          { userId: aarav, type: "feedback.new", title: "Vikram Singh left feedback for React", link: "/u/aarav", createdAt: new Date(Date.now() - 30 * HOUR), readAt: new Date() },
          { userId: aarav, type: "skill.review", title: "Welcome to CampusBridge! Your profile is live.", link: "/u/aarav", createdAt: new Date(Date.now() - 5 * 24 * HOUR), readAt: new Date() },
        ],
      });
    }
  }

  console.log(`Seeded ${skillIds.size} skills, admin (${adminEmail}), ${DEMO.length} students (password Student@123), ${HISTORY.length} past sessions, ${PROJECTS.length} projects.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
