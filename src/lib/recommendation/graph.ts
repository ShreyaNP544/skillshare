/**
 * Pure graph code for recommendations: no database, no framework. See RECOMMENDATIONS.md.
 *
 * The campus is modelled as a weighted, typed graph:
 *   user ──WANTS──▶ skill        user ──OFFERS(level)──▶ skill
 *   skill ◀─CO_OCCURS─▶ skill    (people who list one tend to list the other)
 *   user ◀─INTERACTED─▶ user     (completed sessions, good ratings)
 */

export type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";
export type Format = "ONLINE" | "IN_PERSON" | "BOTH";

export const LEVEL_RANK: Record<Level, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
  EXPERT: 4,
};

export type GraphUser = {
  id: string;
  offers: { skillId: string; level: Level; format: Format }[];
  wants: { skillId: string; currentLevel: Level; targetLevel: Level }[];
};

export type Interaction = { a: string; b: string; weight: number };

type Edge = { to: string; w: number };

export type Graph = {
  adj: Map<string, Edge[]>;
  /** skillId → [skillId, cosine] (top-K neighbours) */
  skillNeighbours: Map<string, { skillId: string; similarity: number }[]>;
  users: Map<string, GraphUser>;
  /** skillId → user ids who offer it */
  teachers: Map<string, Set<string>>;
  /** skillId → user ids who want it */
  learners: Map<string, Set<string>>;
};

/** Edge weights per relation, tuned so a walk from a learner flows toward teachers of what they want. */
export const WEIGHTS = {
  userWantsSkill: 1.0,
  userOffersSkill: 0.35,
  skillToTeacher: 1.0,
  skillToLearner: 0.25,
  skillToSkill: 0.4,
  userToUser: 0.3,
} as const;

const U = (id: string) => `u:${id}`;
const S = (id: string) => `s:${id}`;

function addEdge(
  adj: Map<string, Edge[]>,
  from: string,
  to: string,
  w: number,
) {
  if (w <= 0) return;
  let list = adj.get(from);
  if (!list) adj.set(from, (list = []));
  list.push({ to, w });
}

/** Skill–skill cosine similarity from co-listing (offers ∪ wants), keeping the top K per skill. */
export function skillCoOccurrence(users: GraphUser[], topK = 8) {
  const holders = new Map<string, Set<string>>();
  for (const u of users) {
    for (const s of new Set([
      ...u.offers.map((o) => o.skillId),
      ...u.wants.map((w) => w.skillId),
    ])) {
      if (!holders.has(s)) holders.set(s, new Set());
      holders.get(s)!.add(u.id);
    }
  }
  const pairCounts = new Map<string, number>();
  for (const u of users) {
    const skills = [
      ...new Set([
        ...u.offers.map((o) => o.skillId),
        ...u.wants.map((w) => w.skillId),
      ]),
    ];
    for (let i = 0; i < skills.length; i++)
      for (let j = i + 1; j < skills.length; j++) {
        const key =
          skills[i] < skills[j]
            ? `${skills[i]}|${skills[j]}`
            : `${skills[j]}|${skills[i]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
  }
  const neighbours = new Map<
    string,
    { skillId: string; similarity: number }[]
  >();
  for (const [key, count] of pairCounts) {
    const [a, b] = key.split("|");
    const sim = count / Math.sqrt(holders.get(a)!.size * holders.get(b)!.size);
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      if (!neighbours.has(x)) neighbours.set(x, []);
      neighbours.get(x)!.push({ skillId: y, similarity: sim });
    }
  }
  for (const [k, list] of neighbours)
    neighbours.set(
      k,
      list.sort((p, q) => q.similarity - p.similarity).slice(0, topK),
    );
  return neighbours;
}

export function buildGraph(
  users: GraphUser[],
  interactions: Interaction[],
): Graph {
  const adj = new Map<string, Edge[]>();
  const teachers = new Map<string, Set<string>>();
  const learners = new Map<string, Set<string>>();
  const byId = new Map(users.map((u) => [u.id, u]));

  for (const u of users) {
    for (const o of u.offers) {
      const levelBoost = 0.5 + LEVEL_RANK[o.level] / 8; // 0.625 … 1.0
      addEdge(adj, U(u.id), S(o.skillId), WEIGHTS.userOffersSkill);
      addEdge(adj, S(o.skillId), U(u.id), WEIGHTS.skillToTeacher * levelBoost);
      if (!teachers.has(o.skillId)) teachers.set(o.skillId, new Set());
      teachers.get(o.skillId)!.add(u.id);
    }
    for (const w of u.wants) {
      addEdge(adj, U(u.id), S(w.skillId), WEIGHTS.userWantsSkill);
      addEdge(adj, S(w.skillId), U(u.id), WEIGHTS.skillToLearner);
      if (!learners.has(w.skillId)) learners.set(w.skillId, new Set());
      learners.get(w.skillId)!.add(u.id);
    }
  }

  const skillNeighbours = skillCoOccurrence(users);
  for (const [a, list] of skillNeighbours)
    for (const n of list)
      addEdge(adj, S(a), S(n.skillId), WEIGHTS.skillToSkill * n.similarity);

  for (const { a, b, weight } of interactions) {
    if (!byId.has(a) || !byId.has(b)) continue;
    addEdge(adj, U(a), U(b), WEIGHTS.userToUser * weight);
    addEdge(adj, U(b), U(a), WEIGHTS.userToUser * weight);
  }

  return { adj, skillNeighbours, users: byId, teachers, learners };
}

/**
 * Personalized PageRank (random walk with restart) by power iteration.
 * Each step the walker follows an out-edge with probability ∝ weight, or jumps back to the
 * source with probability `restart`. The stationary distribution scores how "close" every
 * node is to the source, counting all paths, not just direct ones.
 */
export function personalizedPageRank(
  graph: Graph,
  sourceUserId: string,
  { restart = 0.2, iterations = 25 } = {},
) {
  const source = U(sourceUserId);
  const outTotals = new Map<string, number>();
  for (const [n, edges] of graph.adj)
    outTotals.set(
      n,
      edges.reduce((s, e) => s + e.w, 0),
    );

  let rank = new Map<string, number>([[source, 1]]);
  for (let i = 0; i < iterations; i++) {
    const next = new Map<string, number>([[source, restart]]);
    let dangling = 0;
    for (const [node, mass] of rank) {
      const edges = graph.adj.get(node);
      const total = outTotals.get(node) ?? 0;
      if (!edges || total === 0) {
        dangling += mass;
        continue;
      }
      for (const e of edges)
        next.set(
          e.to,
          (next.get(e.to) ?? 0) + (1 - restart) * mass * (e.w / total),
        );
    }
    // Dead ends teleport home so no probability mass is lost.
    next.set(source, (next.get(source) ?? 0) + (1 - restart) * dangling);
    rank = next;
  }

  const users = new Map<string, number>();
  const skills = new Map<string, number>();
  for (const [node, score] of rank) {
    if (node === source) continue;
    if (node.startsWith("u:")) users.set(node.slice(2), score);
    else skills.set(node.slice(2), score);
  }
  return { users, skills };
}

// ───────────────────────────── Scoring ─────────────────────────────

/** How useful a teacher's level is for a learner. Best when the teacher is 1–2 levels above. */
export function levelFit(teacher: Level, learnerCurrent: Level) {
  const gap = LEVEL_RANK[teacher] - LEVEL_RANK[learnerCurrent];
  if (gap <= 0) return 0;
  return gap === 1 ? 1 : gap === 2 ? 0.95 : 0.85;
}

export const formatsCompatible = (a: Format, b: Format) =>
  a === "BOTH" || b === "BOTH" || a === b;

export type Signals = {
  ratingAvg: number | null;
  ratingCount: number;
  reliability: number;
  openSlots: number;
};

export type Match = {
  userId: string;
  score: number;
  kind: "swap" | "teacher" | "learner" | "related";
  /** skills they can teach me: [skillId, their level, fit] */
  teaches: { skillId: string; level: Level; fit: number }[];
  /** skills of mine they want */
  learnsFromMe: string[];
  /** related skills (via co-occurrence) when there's no direct match */
  related: { skillId: string; via: string }[];
  graphScore: number;
  breakdown: {
    direct: number;
    swap: number;
    graph: number;
    availability: number;
    trust: number;
  };
};

export const SCORE_WEIGHTS = {
  direct: 0.4,
  swap: 0.2,
  graph: 0.2,
  availability: 0.1,
  trust: 0.1,
} as const;

/**
 * Ranks every other user for `meId`.
 * score = 0.40·direct + 0.20·swap + 0.20·graph + 0.10·availability + 0.10·trust  (all in [0,1])
 */
export function rankMatches(
  graph: Graph,
  meId: string,
  signals: Map<string, Signals>,
  exclude: Set<string>,
  limit = 30,
): Match[] {
  const me = graph.users.get(meId);
  if (!me) return [];
  const { users: ppr } = personalizedPageRank(graph, meId);
  const maxPpr = Math.max(
    1e-12,
    ...[...ppr.entries()]
      .filter(([id]) => !exclude.has(id) && id !== meId)
      .map(([, s]) => s),
  );
  const myOfferIds = new Set(me.offers.map((o) => o.skillId));
  const myWantIds = new Set(me.wants.map((w) => w.skillId));

  const matches: Match[] = [];
  for (const [id, other] of graph.users) {
    if (id === meId || exclude.has(id)) continue;

    const teaches = me.wants.flatMap((w) => {
      const o = other.offers.find((x) => x.skillId === w.skillId);
      const fit = o ? levelFit(o.level, w.currentLevel) : 0;
      return o && fit > 0 ? [{ skillId: o.skillId, level: o.level, fit }] : [];
    });
    const learnsFromMe = other.wants
      .filter((w) => myOfferIds.has(w.skillId))
      .map((w) => w.skillId);

    const related: { skillId: string; via: string }[] = [];
    if (teaches.length === 0) {
      for (const w of me.wants)
        for (const n of graph.skillNeighbours.get(w.skillId) ?? [])
          if (
            n.similarity >= 0.3 &&
            !myWantIds.has(n.skillId) &&
            other.offers.some((o) => o.skillId === n.skillId)
          )
            related.push({ skillId: n.skillId, via: w.skillId });
    }

    const graphScore = (ppr.get(id) ?? 0) / maxPpr;
    if (
      teaches.length === 0 &&
      learnsFromMe.length === 0 &&
      related.length === 0 &&
      graphScore < 0.05
    )
      continue;

    // Diminishing returns: the best match counts fully, extra matched skills add a little.
    const fits = teaches.map((t) => t.fit).sort((a, b) => b - a);
    const direct = fits.length
      ? Math.min(1, fits[0] + 0.15 * (fits.length - 1))
      : related.length
        ? 0.35
        : 0;
    const swap =
      teaches.length > 0 && learnsFromMe.length > 0
        ? 1
        : learnsFromMe.length > 0
          ? 0.3
          : 0;

    const s = signals.get(id) ?? {
      ratingAvg: null,
      ratingCount: 0,
      reliability: 1,
      openSlots: 0,
    };
    const availability = Math.min(1, s.openSlots / 3);
    // Bayesian-smoothed rating: a 5.0 from one session shouldn't beat 4.8 from twenty.
    const smoothed =
      ((s.ratingAvg ?? 0) * s.ratingCount + 4 * 3) / (s.ratingCount + 3);
    const trust = 0.6 * ((smoothed - 1) / 4) + 0.4 * s.reliability;

    const breakdown = { direct, swap, graph: graphScore, availability, trust };
    const score =
      SCORE_WEIGHTS.direct * direct +
      SCORE_WEIGHTS.swap * swap +
      SCORE_WEIGHTS.graph * graphScore +
      SCORE_WEIGHTS.availability * availability +
      SCORE_WEIGHTS.trust * trust;

    matches.push({
      userId: id,
      score,
      kind:
        swap === 1
          ? "swap"
          : teaches.length
            ? "teacher"
            : learnsFromMe.length
              ? "learner"
              : "related",
      teaches,
      learnsFromMe,
      related: related.slice(0, 3),
      graphScore,
      breakdown,
    });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * "Skills you might want to learn": item-based collaborative filtering over the skill graph,
 * plus PPR mass that reached skill nodes. Skills already on my profile are excluded.
 */
export function suggestSkills(graph: Graph, meId: string, limit = 6) {
  const me = graph.users.get(meId);
  if (!me) return [];
  const mine = new Set([
    ...me.offers.map((o) => o.skillId),
    ...me.wants.map((w) => w.skillId),
  ]);
  const { skills: ppr } = personalizedPageRank(graph, meId);
  const scores = new Map<string, { score: number; because: string }>();

  for (const s of mine)
    for (const n of graph.skillNeighbours.get(s) ?? []) {
      if (mine.has(n.skillId)) continue;
      const prev = scores.get(n.skillId);
      const score = (prev?.score ?? 0) + n.similarity;
      scores.set(n.skillId, {
        score,
        because: prev && prev.score > n.similarity ? prev.because : s,
      });
    }
  for (const [skillId, p] of ppr) {
    if (mine.has(skillId)) continue;
    const prev = scores.get(skillId);
    if (prev) prev.score += p * 5;
  }
  return [...scores.entries()]
    .filter(([id]) => (graph.teachers.get(id)?.size ?? 0) > 0)
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, limit)
    .map(([skillId, v]) => ({
      skillId,
      score: v.score,
      because: v.because,
      teachers: graph.teachers.get(skillId)?.size ?? 0,
    }));
}

/** Supply vs demand per skill, for the admin insight and the "your skill is in demand" nudge. */
export function skillDemand(graph: Graph) {
  const ids = new Set([...graph.teachers.keys(), ...graph.learners.keys()]);
  return [...ids]
    .map((skillId) => {
      const teachers = graph.teachers.get(skillId)?.size ?? 0;
      const learners = graph.learners.get(skillId)?.size ?? 0;
      return {
        skillId,
        teachers,
        learners,
        gap: learners - teachers,
        ratio: learners / Math.max(1, teachers),
      };
    })
    .sort((a, b) => b.gap - a.gap || b.ratio - a.ratio);
}
