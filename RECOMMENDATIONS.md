# How CampusBridge recommends people

CampusBridge suggests people to learn from, people to swap skills with, and skills to learn next. All of these come from one **graph of the campus**: who teaches what, who wants what, and who has already worked with whom.

This document explains the model, the algorithm, how the final score is computed, and how to check it.

- Code: [`src/lib/recommendation/graph.ts`](src/lib/recommendation/graph.ts) (the algorithm itself: no database or framework imports, so it can be tested on its own) and [`src/lib/recommendation/index.ts`](src/lib/recommendation/index.ts) (loads the graph from Postgres and adds display data).
- Where it shows up: **Matches for you** (`/matches`), the dashboard's top matches, the **Best match** sort on Explore, "Skills you might want to learn", and the admin **Skill demand gaps** table.

---

## 1. Why a graph?

A plain filter ("people who offer React") only finds direct matches. It misses three things students actually care about:

1. **Swaps.** Diya teaches UI Design and wants React. Aarav teaches React and wants UI Design. Each is the best match for the other, but a filter on one side doesn't see that.
2. **Related skills.** If nobody on campus teaches *Next.js*, someone who teaches *React* is still useful. The connection between those two skills comes from the data: lots of people list them together.
3. **Trust that spreads.** People who have completed sessions together, and rated each other well, are linked. Someone close to you in that network is a safer suggestion than a stranger.

A graph represents all three at once, and one algorithm (Personalized PageRank) scores every person by how strongly they connect to you, through every path rather than only direct ones.

---

## 2. The graph

```
            WANTS (1.0)                  OFFERS (level-weighted)
   ┌──────┐ ──────────────▶ ┌────────┐ ──────────────────────▶ ┌──────┐
   │ you  │                 │ skill  │                          │ them │
   └──────┘ ◀────────────── └────────┘ ◀────────────────────── └──────┘
      ▲      OFFERS (0.35)      ▲  ▲        WANTS (0.25)            │
      │                         │  │                                │
      │        CO_OCCURS (0.4 × cosine similarity)                  │
      │                    ┌────────┐                               │
      │                    │ skill  │                               │
      │                    └────────┘                               │
      └──────────────── INTERACTED (0.3 × session quality) ─────────┘
```

**Nodes**

| Node | Count |
|---|---|
| User | Every active, verified, onboarded student |
| Skill | Every approved skill in the catalogue |

**Edges and weights** (`WEIGHTS` in `graph.ts`)

| Edge | Direction | Weight | Why |
|---|---|---|---|
| user → skill, **wants** | from the learner | 1.0 | The strongest signal of intent. |
| user → skill, **offers** | from the teacher | 0.35 | You might want people who share your skills, but much less. |
| skill → user, **teacher** | toward the teacher | 1.0 × level boost (0.625 Beginner … 1.0 Expert) | A walk that reaches a skill should mostly flow to the people who can teach it, and more to stronger teachers. |
| skill → user, **learner** | toward the learner | 0.25 | Leads to fellow learners, which is how swaps are found. |
| skill ↔ skill, **co-occurs** | both ways | 0.4 × cosine similarity | "Often listed together." Only the top 8 neighbours per skill are kept. |
| user ↔ user, **interacted** | both ways | 0.3 × (0.5 + avg rating / 10) | Completed sessions, stronger when rated well. |

**Skill similarity (co-occurrence).** For skills *a* and *b*, let *N(a)* be the set of users who list *a* (offered or wanted):

```
similarity(a, b) = |N(a) ∩ N(b)| / sqrt(|N(a)| · |N(b)|)
```

This is cosine similarity on the user–skill matrix. Dividing by the square root stops very popular skills (such as JavaScript) from looking similar to everything.

---

## 3. The algorithm: Personalized PageRank

Imagine someone walking the graph starting at **you**. At every step they either:

- follow an outgoing edge, picking it with probability proportional to its weight, or
- with probability **α = 0.2**, jump back to you (the "restart").

After many steps, the share of time spent on each node is that node's **Personalized PageRank (PPR)** score. Nodes reachable through many short, heavy paths from you score high. Far-away or weakly connected nodes score low.

It's computed by **power iteration** (`personalizedPageRank` in `graph.ts`):

```
r₀ = 1 at you, 0 elsewhere
repeat 25 times:
    r_next[you] = α
    for each node n with mass r[n]:
        for each edge n → m with weight w:
            r_next[m] += (1 − α) · r[n] · w / (total out-weight of n)
    dead-end mass is sent back to you
    r = r_next
```

- **Cost:** each iteration touches every edge once, so a full run is `O(25 × edges)`. For a campus of a few thousand students that takes a few milliseconds, so it's computed per request without any precomputation.
- **Why α = 0.2:** the walk stays local (about 5 steps on average), which matches "people near me in the skill network", but still reaches related skills two hops away.
- **Dead ends** (for example, a user with no skills) send their mass back to you, so nothing leaks out and the scores stay a probability distribution.

The PPR score for every *user* node becomes the **graph** signal below, normalized so the closest person scores 1.0.

---

## 4. Ranking people

PPR says who is *close*. The final ranking also needs to know who is *useful*, so each candidate gets five signals, each between 0 and 1 (`rankMatches` in `graph.ts`):

| Signal | Weight | How it's computed |
|---|---|---|
| **direct** | 0.40 | For each skill you want that they offer: **level fit**. 1 level above you = 1.0, 2 above = 0.95, 3 above = 0.85, same level or below = 0. Best fit + 0.15 for each extra matched skill (capped at 1). If none match directly but they teach a skill related to one you want (similarity ≥ 0.3), the score is 0.35. |
| **swap** | 0.20 | 1.0 if they teach something you want **and** want something you teach (a perfect swap). 0.3 if they only want what you teach. |
| **graph** | 0.20 | Normalized Personalized PageRank (section 3). |
| **availability** | 0.10 | Open slots in the next 14 days, saturating at 3. |
| **trust** | 0.10 | 0.6 × smoothed rating + 0.4 × reliability (below). |

```
score = 0.40·direct + 0.20·swap + 0.20·graph + 0.10·availability + 0.10·trust
```

**Smoothed rating.** A 5.0 from one session shouldn't beat 4.8 from twenty. Ratings are pulled toward a prior of 4.0 with a weight of 3 sessions:

```
smoothed = (avg × count + 4 × 3) / (count + 3)          → mapped from 1–5 to 0–1
```

Only *revealed* feedback counts (both sides submitted, or the 7-day window closed), so blind feedback stays blind.

**Reliability** (`getUserStats` in `src/lib/data/stats.ts`), Laplace-smoothed so one bad day doesn't sink a new user:

```
reliability = (completed + 1) / (completed + 1 + 2·late_cancellations + 3·no_shows)
```

**Match kinds** shown on the cards:

| Kind | Rule |
|---|---|
| Perfect swap | swap = 1.0 |
| Can teach you | at least one direct skill match |
| Wants to learn from you | they want something you teach |
| Related skills | only a related-skill match, or graph proximity |

**Excluded:** you, anyone you've blocked or who blocked you, suspended or unverified accounts, people who haven't finished onboarding, hidden (moderated) skill listings, and unapproved skills.

**Explanations.** Every card says why it was suggested, built from the matched skills, for example *"Teaches React (advanced), which you want to learn · Wants to learn UI Design, which you teach"*. The card also shows the score as "% match".

---

## 5. Skills you might want to learn

This is item-based collaborative filtering over the same graph (`suggestSkills`):

1. For every skill on your profile, take its co-occurrence neighbours and add up their similarities.
2. Add the PPR mass that reached each skill node (× 5), so skills close to you in the whole network rank higher.
3. Drop skills already on your profile, and skills nobody teaches yet (a suggestion you can't act on isn't useful).
4. Show the top 6, each with the skill that led to it: *"Often paired with React · 3 teachers"*.

---

## 6. Skill demand (admin insight)

`skillDemand` counts teachers and learners per skill. The admin overview lists the skills with the biggest gap (learners − teachers). These are good topics for a club workshop or a call for mentors.

---

## 7. A worked example (seed data)

The seed (`pnpm db:seed`) creates 7 students. For **Aarav** (teaches React, JavaScript, Next.js; wants UI Design, Public Speaking):

| Rank | Person | Kind | Why |
|---|---|---|---|
| 1 | Diya | Perfect swap | Teaches UI Design; wants React and JavaScript |
| 2 | Rohan | Can teach you | Teaches Public Speaking |
| 3 | Vikram | Wants to learn from you | Wants React |
| 4 | Sara | Wants to learn from you | Wants JavaScript |

Diya scores highest because every signal points the same way: direct match (UI Design, Beginner → Advanced teacher), a perfect swap, and she is the closest node to Aarav in the graph (two strong paths: Aarav → UI Design → Diya, and Aarav → React ← Diya wants).

You can reproduce this from the terminal:

```bash
pnpm tsx scripts/check-recommendations.ts aarav@campus.dev
```

---

## 8. Design choices and limits

- **Computed on read, not precomputed.** At campus scale, building the graph and running 25 PPR iterations is cheap, and results are always current: a new skill or completed session counts immediately. The graph is memoised per request with React `cache`. At a larger scale, the next step would be to cache the graph for a few minutes (`"use cache"` with a tag invalidated when skills change) or to precompute PPR vectors in a background job.
- **Deterministic and explainable.** There's no trained model. Every number traces back to profiles, sessions and ratings, and each card shows its reasons. That matters for trust, and it makes the ranking easy to defend in a demo.
- **Cold start.** A brand-new user with only wants still gets direct and related matches immediately. The graph and trust signals simply contribute less until they have history.
- **Tuning.** All weights are constants at the top of `graph.ts` (`WEIGHTS`, `SCORE_WEIGHTS`), so they can be adjusted in one place.
