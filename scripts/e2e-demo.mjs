/**
 * End-to-end check of the judges' demo, driven through the real server actions over HTTP.
 *
 *   1. pnpm build
 *   2. EMAIL_TRANSPORT=console PORT=3100 pnpm start > server.log
 *   3. node scripts/e2e-demo.mjs http://localhost:3100 server.log
 *
 * Reads OTP codes from the server log (console email transport), so no inbox is needed.
 */
import { readFileSync } from "node:fs";
import "dotenv/config";
import pg from "pg";

const BASE = process.argv[2] ?? "http://localhost:3100";
const LOG = process.argv[3] ?? "server.log";
const manifest = JSON.parse(
  readFileSync(".next/server/server-reference-manifest.json", "utf8"),
);
const ACTIONS = Object.fromEntries(
  Object.entries(manifest.node).map(([id, v]) => [v.exportedName, id]),
);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
// Repeated test runs would otherwise hit the real sign-up / OTP rate limits.
await db.query(`delete from "RateLimit"`);

let failures = 0;
const check = (cond, label) => {
  console.log(`${cond ? "  ✔" : "  ✘"} ${label}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Minimal cookie-jar "browser". */
function browser() {
  const jar = new Map();
  const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const store = (res) => {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      const [k, v] = [pair.slice(0, i), pair.slice(i + 1)];
      if (v) jar.set(k, v);
      else jar.delete(k);
    }
  };
  return {
    jar,
    async get(path) {
      const res = await fetch(BASE + path, {
        headers: { cookie: cookieHeader() },
        redirect: "manual",
      });
      store(res);
      return {
        status: res.status,
        location: res.headers.get("location"),
        html: await res.text(),
      };
    },
    /** Calls a server action the way the React client does. */
    async action(name, args, path = "/") {
      const id = ACTIONS[name];
      if (!id) throw new Error(`No action ${name}`);
      const res = await fetch(BASE + path, {
        method: "POST",
        headers: {
          "Next-Action": id,
          "Content-Type": "text/plain;charset=UTF-8",
          Accept: "text/x-component",
          cookie: cookieHeader(),
        },
        body: JSON.stringify(args),
        redirect: "manual",
      });
      store(res);
      const text = await res.text();
      const redirect =
        res.headers.get("x-action-redirect")?.split(";")[0] ?? null;
      const m = text.match(/\{"ok":(true|false).*\}/);
      let result = null;
      if (m) {
        // The RSC line may contain trailing data; trim to the balanced JSON object.
        let depth = 0;
        let end = 0;
        for (let i = 0; i < m[0].length; i++) {
          if (m[0][i] === "{") depth++;
          if (m[0][i] === "}" && --depth === 0) {
            end = i + 1;
            break;
          }
        }
        result = JSON.parse(m[0].slice(0, end));
      }
      return { status: res.status, redirect, result, text };
    },
  };
}

const lastOtp = async (email) => {
  for (let i = 0; i < 20; i++) {
    const log = readFileSync(LOG, "utf8");
    const re = new RegExp(
      `to_email: '${email.replace(/[.+]/g, "\\$&")}'[\\s\\S]*?code: '(\\d{6})'`,
      "g",
    );
    const all = [...log.matchAll(re)];
    if (all.length) return all.at(-1)[1];
    await sleep(250);
  }
  throw new Error(`No OTP for ${email}`);
};
const skillId = async (name) =>
  (await db.query(`select id from "Skill" where name=$1`, [name])).rows[0].id;

async function signUpAndVerify(name, email) {
  const b = browser();
  const r = await b.action(
    "signup",
    [{ name, email, password: "Passw0rd!", confirmPassword: "Passw0rd!" }],
    "/signup",
  );
  check(r.result?.ok, `${name}: sign up`);
  const login = await b.action(
    "login",
    [{ email, password: "Passw0rd!" }],
    "/login",
  );
  check(
    login.result?.data?.needsVerification === true,
    `${name}: unverified login is sent to OTP`,
  );
  await sleep(300);
  const bad = await b.action(
    "verifyEmail",
    [{ email, code: "000000" }],
    "/verify",
  );
  check(bad.result?.ok === false, `${name}: wrong OTP rejected`);
  const code = await lastOtp(email);
  const ok = await b.action("verifyEmail", [{ email, code }], "/verify");
  check(
    ok.redirect?.includes("/onboarding") &&
      b.jar.has("cb_at") &&
      b.jar.has("cb_rt"),
    `${name}: OTP verified → logged in with access + refresh cookies`,
  );
  const reuse = await browser().action(
    "verifyEmail",
    [{ email, code }],
    "/verify",
  );
  check(reuse.result?.ok === false, `${name}: OTP can't be reused`);
  return b;
}

const stamp = Date.now();
const emailA = `teacher.${stamp}@campus.dev`;
const emailB = `learner.${stamp}@campus.dev`;

console.log("\n1. Accounts with email OTP");
const A = await signUpAndVerify("Tara Teacher", emailA);
const B = await signUpAndVerify("Leo Learner", emailB);
const C = browser();
const cLogin = await C.action(
  "login",
  [{ email: "diya@campus.dev", password: "Student@123" }],
  "/login",
);
check(cLogin.redirect?.startsWith("/dashboard"), "Seeded student logs in");

console.log("\n2. Student A publishes a skill and availability");
const react = await skillId("React");
const ui = await skillId("UI Design");
check(
  (
    await A.action(
      "saveOffer",
      [{ skillId: react, level: "ADVANCED", format: "ONLINE" }],
      "/onboarding",
    )
  ).result?.ok,
  "A offers React (Advanced)",
);
check(
  (
    await A.action(
      "saveWant",
      [{ skillId: ui, currentLevel: "BEGINNER", targetLevel: "INTERMEDIATE" }],
      "/onboarding",
    )
  ).result?.ok,
  "A wants UI Design",
);
const start = new Date(Date.now() + 150_000);
const slot = await A.action(
  "createSlots",
  [
    {
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 30 * 60_000).toISOString(),
      format: "ONLINE",
      repeatWeeks: 1,
    },
  ],
  "/availability",
);
check(slot.result?.ok, "A publishes a slot");
const overlap = await A.action(
  "createSlots",
  [
    {
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 30 * 60_000).toISOString(),
      format: "ONLINE",
      repeatWeeks: 1,
    },
  ],
  "/availability",
);
check(overlap.result?.ok === false, "Overlapping slot is rejected");
const done = await A.action("finishOnboarding", [], "/onboarding");
check(done.result?.ok, "A finishes onboarding");
const slotId = (
  await db.query(
    `select s.id from "Slot" s join "User" u on u.id=s."ownerId" where u.email=$1`,
    [emailA],
  )
).rows[0].id;

console.log("\n3. Student B discovers A");
await B.action(
  "saveOffer",
  [{ skillId: ui, level: "ADVANCED", format: "BOTH" }],
  "/onboarding",
);
await B.action(
  "saveWant",
  [{ skillId: react, currentLevel: "BEGINNER", targetLevel: "INTERMEDIATE" }],
  "/onboarding",
);
await B.action("finishOnboarding", [], "/onboarding");
const usernameA = (
  await db.query(`select username from "User" where email=$1`, [emailA])
).rows[0].username;
const matches = await B.get("/matches");
check(
  matches.status === 200 &&
    matches.html.includes("Tara Teacher") &&
    matches.html.includes("Perfect swap"),
  "A appears in B's matches as a perfect swap",
);
const search = await B.get(`/explore?skill=${react}&level=ADVANCED`);
check(search.html.includes("Tara Teacher"), "Search by skill + level finds A");
const profile = await B.get(`/u/${usernameA}`);
check(
  profile.status === 200 && !profile.html.includes(emailA),
  "A's public profile does NOT contain A's email",
);

console.log("\n4. Requests, authorization and double booking");
const reqB = await B.action(
  "createRequest",
  [
    {
      slotId,
      skillId: react,
      swapSkillId: ui,
      message: "I want to learn React hooks for my project.",
    },
  ],
  `/u/${usernameA}`,
);
check(
  reqB.redirect?.startsWith("/requests/"),
  `B requests the slot (skill swap) ${reqB.result?.error ?? ""}`,
);
const reqC = await C.action(
  "createRequest",
  [
    {
      slotId,
      skillId: react,
      message: "Could you help me with React state management?",
    },
  ],
  `/u/${usernameA}`,
);
check(
  reqC.redirect?.startsWith("/requests/"),
  "C requests the same slot (pending requests can coexist)",
);
const dupe = await B.action(
  "createRequest",
  [
    {
      slotId,
      skillId: react,
      message: "Second request for the same slot please.",
    },
  ],
  `/u/${usernameA}`,
);
check(dupe.result?.ok === false, "B can't request the same slot twice");
const idB = reqB.redirect.split("/").pop();
const idC = reqC.redirect.split("/").pop();

const selfAccept = await B.action("acceptRequest", [idB], `/requests/${idB}`);
check(
  selfAccept.result?.ok === false,
  `Requester can't accept their own request (“${selfAccept.result?.error}”)`,
);
const strangerView = await C.get(`/requests/${idB}`);
check(
  strangerView.status === 404 ||
    strangerView.html.includes("can't find that page") ||
    strangerView.html.includes("NEXT_HTTP_ERROR_FALLBACK;404"),
  "Non-participant can't open someone else's request",
);

const [r1, r2] = await Promise.all([
  A.action("acceptRequest", [idB], `/requests/${idB}`),
  A.action("acceptRequest", [idC], `/requests/${idC}`),
]);
const oks = [r1, r2].filter((r) => r.result?.ok).length;
check(
  oks === 1 &&
    [r1, r2].some((r) => r.result?.error === "This slot is already booked."),
  `Two simultaneous accepts on one slot → exactly one wins, the other is told it is booked (${[r1, r2].map((r) => (r.result?.ok ? "ok" : r.result?.error)).join(" | ")})`,
);
const winner = r1.result?.ok
  ? { id: idB, learner: B }
  : { id: idC, learner: C };
const loserId = winner.id === idB ? idC : idB;
const statuses = (
  await db.query(`select id, status from "SessionRequest" where "slotId"=$1`, [
    slotId,
  ])
).rows;
check(
  statuses.find((s) => s.id === loserId)?.status === "DECLINED",
  "The other pending request was auto-declined",
);
check(
  (await db.query(`select status from "Slot" where id=$1`, [slotId])).rows[0]
    .status === "BOOKED",
  "Slot is now BOOKED",
);

console.log("\n5. Contact consent");
let page = await winner.learner.get(`/requests/${winner.id}`);
check(
  !page.html.includes(emailA),
  "Before consent, A's email is hidden from the learner",
);
check(
  (await A.action("shareContact", [winner.id], `/requests/${winner.id}`)).result
    ?.ok,
  "A shares contact on this request",
);
page = await winner.learner.get(`/requests/${winner.id}`);
check(
  page.html.includes(emailA),
  "After consent, the learner sees A's email on this request",
);
const loserBrowser = winner.learner === B ? C : B;
check(
  !(await loserBrowser.get(`/u/${usernameA}`)).html.includes(emailA),
  "Other students still can't see it",
);

console.log("\n6. Schedule → complete → feedback");
check(
  (
    await A.action(
      "confirmMeeting",
      [
        {
          requestId: winner.id,
          meetingDetails: "https://meet.google.com/abc-defg-hij",
        },
      ],
      `/requests/${winner.id}`,
    )
  ).result?.ok,
  "Meeting confirmed → SCHEDULED",
);
const early = await A.action(
  "markComplete",
  [winner.id],
  `/requests/${winner.id}`,
);
if (Date.now() < start.getTime())
  check(early.result?.ok === false, "Can't complete before the session starts");
const wait = start.getTime() - Date.now() + 1500;
if (wait > 0) {
  console.log(`  … waiting ${Math.ceil(wait / 1000)}s for the slot to start`);
  await sleep(wait);
}
check(
  (await A.action("markComplete", [winner.id], `/requests/${winner.id}`)).result
    ?.ok,
  "A marks it complete",
);
check(
  (
    await winner.learner.action(
      "markComplete",
      [winner.id],
      `/requests/${winner.id}`,
    )
  ).result?.ok,
  "Learner confirms → COMPLETED",
);
check(
  (
    await db.query(`select status from "SessionRequest" where id=$1`, [
      winner.id,
    ])
  ).rows[0].status === "COMPLETED",
  "Request is COMPLETED in the database",
);
check(
  (
    await winner.learner.action(
      "submitFeedback",
      [
        {
          requestId: winner.id,
          rating: 5,
          comment: "Great teacher!",
          tags: ["Patient"],
        },
      ],
      `/requests/${winner.id}`,
    )
  ).result?.ok,
  "Learner leaves feedback",
);
const twice = await winner.learner.action(
  "submitFeedback",
  [{ requestId: winner.id, rating: 1, tags: [] }],
  `/requests/${winner.id}`,
);
check(twice.result?.ok === false, "Feedback only once per session");
let prof = await B.get(`/u/${usernameA}`);
check(
  !prof.html.includes("Great teacher!"),
  "Feedback is blind until both sides submit",
);
check(
  (
    await A.action(
      "submitFeedback",
      [{ requestId: winner.id, rating: 4, tags: ["Engaged"] }],
      `/requests/${winner.id}`,
    )
  ).result?.ok,
  "A leaves feedback too",
);
prof = await B.get(`/u/${usernameA}`);
check(
  prof.html.includes("Great teacher!"),
  "Now the feedback shows on A's profile",
);

console.log("\n7. Sessions");
const logout = await A.action("logout", [], "/dashboard");
check(logout.redirect?.startsWith("/login"), "Logout");
const after = await A.get("/dashboard");
check(
  after.status === 307 && after.location.includes("/login"),
  "After logout, the app redirects to login",
);

// Remove the accounts this run created (cascades to their slots, requests, feedback).
await db.query(`delete from "User" where email in ($1, $2)`, [emailA, emailB]);
await db.end();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
