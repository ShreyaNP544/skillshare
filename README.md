# CampusBridge

Skills, projects and peer mentorship for a campus. Students list what they can teach and want to learn, publish availability, find each other (including perfect skill swaps), and run every session from request to feedback. Contact details stay private until someone chooses to share them.

- Feature plan: [PLAN.md](PLAN.md)
- How recommendations work: [RECOMMENDATIONS.md](RECOMMENDATIONS.md)

## Stack

Next.js 16 (App Router, Cache Components, server actions) · Prisma 7 + PostgreSQL (Neon) · Untitled UI (React Aria + Tailwind v4) · Zustand · Zod · JWT (`jose`) with rotating refresh tokens · EmailJS for OTP email.

## Getting started

```bash
pnpm install
cp .env.example .env         # fill in DATABASE_URL, DIRECT_URL, JWT_SECRET, EmailJS keys
pnpm db:deploy               # apply migrations
pnpm db:seed                 # skill catalogue, an admin, 7 demo students with slots
pnpm dev
```

Seeded logins: `admin@campus.dev` / `Admin@12345` (admin), and e.g. `aarav@campus.dev` / `Student@123` (student). Demo students: aarav, diya, kabir, meera, rohan, sara, vikram (all `@campus.dev`).

No EmailJS account yet? In development, emails (including OTP codes) are printed to the terminal. For a production build on a demo machine, set `EMAIL_TRANSPORT=console`.

### EmailJS setup

1. Create a service and an email template whose body uses `{{code}}`, `{{message}}` and `{{to_name}}`, and whose "To" field is `{{to_email}}`.
2. In **Account → Security**, enable **Allow EmailJS API for non-browser applications**. Codes are generated, hashed and sent on the server, so they never reach the browser.
3. Copy the service ID, template ID, public key and private key into `.env`.

## Project layout

```
prisma/              schema, migrations (incl. hand-written partial unique indexes), seed
src/
  actions/           server actions (all mutations): auth, requests, slots, skills, projects, admin…
  app/               routes: (auth) pages, (app) pages, api/requests/[id]/ics
  components/        app/ (shared), feature folders, plus the Untitled UI library (base/, application/…)
  constants/         routes, auth limits, levels, statuses
  hooks/             use-server-action, use-query-params, use-countdown, use-disclosure…
  lib/
    auth/            JWT, refresh-token rotation, password hashing, DAL (session checks)
    data/            read queries for pages (DTOs, no contact details unless consented)
    recommendation/  graph + Personalized PageRank
    requests.ts      request state machine + lazy expiry / auto-complete
  proxy.ts           silent token refresh + optimistic redirects (Next 16 "middleware")
  schemas/           zod validation shared by forms and actions
  stores/            zustand: toasts, session, onboarding wizard, explore view
  utils/             pure helpers (dates, strings, .ics)
```

## How the hard parts work

**Auth.** Sign-up creates an unverified account and emails a 6-digit OTP (HMAC-hashed at rest, 10-minute expiry, single use, 5 attempts, 60-second resend cooldown, hourly cap). Login issues a 15-minute JWT access token and a 7-day opaque refresh token, both in httpOnly cookies. `proxy.ts` rotates the refresh token when the access token expires; replaying an already-rotated token revokes that whole login. The DAL checks the database on every request, so logout, password change or suspension take effect immediately. Failed logins lock the account for 15 minutes after 5 tries, and rate limits are stored in Postgres so they hold across instances.

**No double booking.** Accepting a request flips the slot `OPEN → BOOKED` with a conditional update inside a transaction. The slot row lock makes concurrent accepts queue, so the second one sees `BOOKED` and fails cleanly. As a backstop, a partial unique index allows only one accepted, scheduled or completed request per slot. Every other pending request on the slot is auto-declined, and the learner's other requests at the same time are withdrawn.

**Authorization.** Every action re-reads the session and checks the request's transition table (`TRANSITIONS` in `src/lib/requests.ts`): only the owner can accept or decline, only participants can see a request (anyone else gets a 404), and admin actions check the role on the server.

**Privacy.** Public profiles and search never select email, phone or WhatsApp. Contact is shared per request, by choice, after acceptance, and can be withdrawn. Admins can see contact details only for a user they're handling a report about, and each view is written to the audit log.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma |
| `pnpm e2e` | End-to-end demo check against a running production server (see `scripts/e2e-demo.mjs`) |
| `pnpm tsx scripts/check-recommendations.ts <email>` | Print graph recommendations for a user |
