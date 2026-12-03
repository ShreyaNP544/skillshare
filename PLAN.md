# CampusBridge: Feature Plan

A campus platform where students teach what they know, learn what they don't, and find people to build projects with. Students list skills they offer and skills they want, publish when they're free, find compatible peers, and run each session from request to feedback. Contact details stay private until both people agree to share them.

This document covers **what** we're building. The tech design (schema, API routes, folder layout) comes next, in a separate doc.

**Priority labels used below**

| Label | Meaning |
|---|---|
| **MVP** | Required by the brief. Must work in the demo. |
| **P1** | Our extras. Build after the MVP is solid; these are what make it "the better version". |
| **P2** | Stretch. Only if time is left. |

---

## 1. Users and roles

| Role | Who | Can do |
|---|---|---|
| **Student** | Any verified campus user | Manage their profile, skills and slots; search; send and answer requests; give feedback; report users. The same account can both teach and learn. |
| **Admin** | Platform staff | Everything a student can, plus moderate users and content, manage the skill catalogue, handle reports and view platform stats. |

"Offering" and "seeking" aren't separate account types. They're what a student does with a given skill, so one person can teach React and learn guitar.

---

## 2. Authentication and account security (MVP)

Authentication uses our own JWT setup with email OTP verification sent through EmailJS.

### 2.1 Sign up
- Fields: full name, email, password, confirm password.
- **Campus email only** (P1): the admin sets allowed domains (for example `@college.edu`), and other domains are rejected.
- Password rules: at least 8 characters, with at least one letter and one number. Checked on both client and server.
- The account is created as **unverified**. An unverified user can't log in or use any feature.
- If the email is already registered, show a generic message so the form can't be used to check which emails have accounts.

### 2.2 Email verification by OTP
- The server generates a **6-digit OTP** and emails it through EmailJS.
- The OTP is **valid for 10 minutes** and **works once**. A newer OTP replaces the older one.
- The server stores only a **hash** of the OTP, never the plain code.
- The client never sees the OTP. It's generated and sent server-side only.
- **5 wrong attempts** on the same OTP invalidate it, and the user must request a new one.
- **Resend** has a 60-second cooldown and a limit of 5 per hour per email.
- After a correct OTP, the account becomes **verified** and the user is logged in.

### 2.3 Log in
- Email and password. Only verified, non-suspended accounts can log in.
- An unverified account that tries to log in is sent to the OTP screen with a fresh code.
- Failed attempts are rate-limited: after 5 failures in 15 minutes, the account is temporarily locked and the user sees a clear message saying so.
- Error messages don't say which field was wrong ("Invalid email or password").

### 2.4 Sessions (JWT)
- **Access token**: short-lived (15 minutes), sent with every request.
- **Refresh token**: longer-lived (7 days), kept in an **httpOnly, secure, SameSite cookie** so page scripts can't read it.
- Refresh tokens **rotate**: each use issues a new one and retires the old one. If a retired token is reused, every session for that user is revoked, because that reuse means the token was stolen.
- **Log out** revokes the current refresh token. **Log out everywhere** revokes all of them (P1).
- Changing the password, or an admin suspending the account, revokes every session.

### 2.5 Forgot or change password
- **Forgot password**: the user enters an email, gets an OTP (same rules as 2.2), then sets a new password. The response is the same whether or not the email exists.
- **Change password** (while logged in): requires the current password.
- Both end every other session.

### 2.6 Authorization rules (applied everywhere)
- Every API action checks **who the user is** and **whether they're allowed to touch this record**, on the server. Hiding a button in the UI doesn't count.
- Students can only edit their own profile, skills, slots and feedback.
- Only the two participants in a request can see or act on it, and only through the transitions in section 6.
- Admin-only screens and actions check the role on the server.
- Suspended users are blocked at the API layer, not just in the UI.

---

## 3. Profiles and privacy (MVP)

### 3.1 Profile fields
| Field | Visibility |
|---|---|
| Name, photo, department, year, short bio | Public to logged-in students |
| Skills offered and skills wanted, with levels | Public |
| Average rating and number of sessions completed | Public |
| Links (GitHub, portfolio, LinkedIn) | Public, optional |
| **Email, phone, WhatsApp, other contact handles** | **Private**: see 3.2 |

### 3.2 Contact consent
- Contact details are **never** in a public profile, a search result or an API response to anyone else, unless consent rules allow it.
- Contact is shared **per request**. Once a request is **Accepted**, either person can choose to "Share my contact with this person". The other person only sees the details that were shared, and only inside that request.
- Sharing can be withdrawn while the request is still active.
- Without any contact sharing, the two students talk through the **in-request chat** (P1), so nobody has to give out a phone number to get a session done.
- Admins can see contact details only when handling a report, and every such view is logged.

### 3.3 Profile completeness
- A student needs at least one skill (offered or wanted) before they appear in search.
- A progress bar suggests what's missing: photo, bio, skills, slots (P1).

---

## 4. Skills (MVP)

### 4.1 Skill catalogue
- Skills come from a **shared catalogue** (for example "React", "Calculus II", "Guitar"), grouped into categories such as Programming, Design, Math and Music.
- Students choose from the catalogue so search works ("JS" and "JavaScript" don't end up as two separate skills).
- A student can **suggest a new skill**. It stays pending until an admin approves it, merges it with an existing one or rejects it (P1). Until then, only that student's profile shows it.

### 4.2 Skills offered
- Skill, **level** (Beginner / Intermediate / Advanced / Expert), optional short description ("I can help with hooks and state management"), and **session formats**: Online, In person, or both.
- Optional "proof" link, such as a project or certificate (P1).

### 4.3 Skills wanted
- Skill, **current level**, **target level**, and an optional note ("preparing for an internship interview").

### 4.4 Levels
One four-step scale used everywhere: **Beginner → Intermediate → Advanced → Expert**. Search filters use the same scale.

---

## 5. Availability slots (MVP)

### 5.1 Publishing slots
- A student adds **time slots** with a date, start time, end time, format (online or in person) and an optional location ("Library, 2nd floor").
- Slots can be **one-off** or **weekly recurring** for a set number of weeks (P1).
- A slot can be tied to specific skills, or left open for any skill the student offers.
- Rules: the end time must be after the start time, the slot must be in the future, a slot is 15 minutes to 3 hours long, and a student's own slots can't overlap.

### 5.2 Slot states
| State | Meaning |
|---|---|
| **Open** | Free to request |
| **Held** | One or more pending requests exist. Still requestable (see 6.3). |
| **Booked** | A request was accepted. No one else can book it. |
| **Past** | The time has passed |
| **Cancelled** | The owner removed it |

### 5.3 Editing and deleting
- Open slots can be edited or deleted freely.
- A booked slot **can't be edited**. The owner has to cancel the session (section 6), which notifies the other student.

### 5.4 Calendar view
- Students see their own week as a calendar: open slots, pending requests and confirmed sessions (P1).
- **Add to calendar** (.ics download) for confirmed sessions (P1).

---

## 6. Requests and sessions (MVP, the core of the product)

### 6.1 Request types
| Type | What it's for | Needs a slot? |
|---|---|---|
| **Session** | "Teach me X" | Yes, pick one of the teacher's slots |
| **Skill swap** (P1) | "I teach you X, you teach me Y" | Yes, one slot from each person |
| **Collaboration** | "Join my project / build something together" | No, it's about a project, not a time |

### 6.2 Status flow

```
              ┌──────────► Declined
              │
Requested ────┼──────────► Cancelled (by requester)
              │
              ├──────────► Expired (no answer before the slot starts)
              │
              ▼
          Accepted ──────► Cancelled (by either, with a reason)
              │
              ▼
          Scheduled ─────► Cancelled (by either, with a reason)
              │      └───► No-show (reported by either, after the slot ends)
              ▼
          Completed ─────► Feedback (both sides)
```

**Who can do what**

| Transition | Who | When |
|---|---|---|
| Create → **Requested** | Learner (requester) | The slot is Open or Held, and it isn't their own slot |
| Requested → **Accepted** | Skill owner only | Before the slot starts |
| Requested → **Declined** | Skill owner only | Any time before acceptance. An optional reason is shown to the requester. |
| Requested → **Cancelled** | Requester only | Before acceptance |
| Requested → **Expired** | System | The slot starts and nobody answered |
| Accepted → **Scheduled** | System, automatically, once the meeting details (online link or place) are confirmed. With in-request chat, either participant can confirm. | Before the slot starts |
| Accepted/Scheduled → **Cancelled** | Either participant | Before the slot starts. A reason is required. Cancelling less than 2 hours before the slot counts against the canceller's reliability score (P1). |
| Scheduled → **Completed** | Either participant marks it complete, and the other confirms. If the other doesn't respond, it completes automatically after 48 hours. | After the slot's start time |
| Scheduled → **No-show** | Either participant | After the slot ends. The other person can dispute it, and the admin decides. |

Collaboration requests use a shorter flow: **Requested → Accepted / Declined → Active → Completed**.

Every status change is recorded with who made it and when, so the request has a full timeline.

### 6.3 Preventing double booking (what the judges will probe)
- A slot can have **several pending requests**, but only **one accepted** request.
- When the owner accepts one, the slot becomes **Booked** in the same database step, and every other pending request for that slot is **automatically declined** with the message "This slot was booked by someone else".
- If two accepts or two bookings happen at the same instant, the database guarantees that only one succeeds. The other gets a clear error and the UI refreshes. This is enforced in the database, not only checked in code.
- A learner can't have two active requests that overlap in time, and can't request a slot that clashes with their own confirmed session.
- A learner can't send the same slot more than one request.
- The owner can't accept a request for a slot that has already started.

### 6.4 Request details
- The requester writes a message: what they want to learn, their current level, and any goal.
- Both participants see a request page with the status timeline, the slot, the message, meeting details, shared contact (if any) and chat (P1).

### 6.5 Limits that stop spam
- At most **5 pending outgoing requests** per student at a time.
- At most **3 requests per day** from one student to the same person.

---

## 7. Feedback (MVP)

- After a session is **Completed**, both people can leave feedback for **7 days**.
- Fields: **1–5 star rating**, an optional comment, and quick tags ("Clear explanations", "Patient", "Well prepared", "Punctual").
- The learner rates the teacher; the teacher rates the learner (reliability and preparation).
- Each person can leave feedback **once per session**. Only participants in a completed session can leave it.
- **Blind until both submit** (P1): neither person sees the other's feedback until both have submitted or the 7 days are up, so nobody rates the other in retaliation.
- The profile shows the average rating, the number of ratings and recent comments.
- Feedback can be reported if it's abusive. Admins can hide it.

---

## 8. Discovery: search, filters and matching (MVP plus P1)

### 8.1 Search and filters (MVP)
- Search by **skill name** (with autocomplete from the catalogue) or by person's name.
- Filters:
  - **Skill** and **category**
  - **Level** (minimum level offered)
  - **Has availability** in the next 7 or 14 days
  - **Format**: online or in person
  - **Department** and **year** (P1)
  - **Minimum rating** (P1)
- Sort by: best match, highest rated, most sessions, soonest availability.
- Results show the student card (name, photo, department, matching skills with levels, rating and next available slot). Contact details never appear here.
- Pagination, and an empty state with a suggestion when nothing matches.

### 8.2 Compatible peers, "Matches for you" (P1)
A dashboard section that suggests people without the student having to search:
- **Teach-me matches**: people who offer what I want, at a level above mine.
- **Perfect swaps**: people who offer what I want **and** want what I offer. These are the best matches and are highlighted.
- The score uses: skill overlap, level gap, overlapping free time, rating and reliability.
- Each suggestion explains why it was made ("Offers React (Advanced), wants Figma, which you offer").

---

## 9. Projects and collaboration (P1)

- A student can post a **project**: title, description, skills needed, team size and status (Recruiting / In progress / Done).
- Other students browse projects, filter them by skill, and send a **collaboration request** with a short pitch.
- The owner accepts or declines. Accepted members appear on the project page.
- Contact sharing uses the same consent rules as section 3.2.

---

## 10. Notifications (MVP in-app, P1 email)

| Event | Who is told |
|---|---|
| New request | Skill owner |
| Accepted / declined / auto-declined | Requester |
| Cancelled | The other participant |
| Session in 1 hour (reminder) | Both (P1) |
| Asked to confirm completion | The other participant |
| Feedback reminder | Anyone who hasn't left feedback yet (P1) |
| Contact shared with you | The other participant |
| Report outcome | Reporter |

- In-app: a bell icon with an unread count and a notification list, where each item links to the related page.
- Email: for important events only (new request, accepted, cancelled, reminders). Users can turn each type off in settings (P1).

---

## 11. Trust and safety (P1)

- **Report** a user, a skill listing, a project or a piece of feedback, with a reason and details.
- **Block** a user: neither person can see the other in search, send each other requests or chat. All pending requests between them are cancelled.
- **Reliability score**: based on completed sessions, late cancellations and no-shows. Shown as a badge ("Highly reliable") rather than a raw number.
- Automatic temporary limits for repeated no-shows (for example, no new requests for 7 days after 3 no-shows in 30 days).

---

## 12. Admin panel (MVP basic, P1 full)

| Feature | Priority |
|---|---|
| Dashboard: users, verified users, sessions by status, completion rate, top skills, most-wanted skills with too few teachers | MVP (basic numbers), P1 (charts) |
| Users: search, view, **suspend / reinstate** (suspending ends all their sessions and cancels upcoming requests, with notice to the other side) | MVP |
| Skill catalogue: add, rename, merge, approve or reject suggestions, manage categories | P1 |
| Reports queue: review, take action (warn, hide content, suspend), resolve with a note | P1 |
| Hide feedback or listings | P1 |
| Allowed email domains for sign-up | P1 |
| Audit log of admin actions | P1 |

Admins **can't** act as a participant in someone else's request, or change ratings.

---

## 13. Student dashboard (MVP)

The page a student lands on after logging in:
- **Upcoming sessions** (next 7 days), with quick actions.
- **Pending requests**: incoming (to answer) and outgoing (waiting on others).
- **Needs your action**: confirm completion, leave feedback.
- **Matches for you** (P1).
- Stats: sessions taught, sessions learned, average rating, hours shared (P1).

---

## 14. Extra features: what makes this the better version

A summary of the P1 additions above and some smaller ones:

1. **Perfect-swap matching**: suggests mutual teach-and-learn pairs, with the reason shown.
2. **Skill swap requests**: one request for an exchange in both directions.
3. **Contact sharing per request with consent**, plus **in-request chat**, so nobody has to give out a phone number.
4. **Blind two-way feedback** and a **reliability score**, so ratings are honest and no-shows have a cost.
5. **Project board** for finding collaborators, not only teachers.
6. **Calendar view and .ics export** for confirmed sessions.
7. **Trust and safety**: report, block, admin review queue and audit log.
8. **Campus-only sign-up** through email domain rules.
9. **Skill demand insights** for admins: which wanted skills have too few teachers. Useful for clubs and workshops.
10. **Badges** (P2): "First session", "10 sessions taught", "Top rated in Python".
11. **Learning goals** (P2): a student sets a goal ("Get to Intermediate in SQL") and tracks sessions toward it.
12. **Group sessions** (P2): a teacher opens a slot with 2–5 seats instead of one.

---

## 15. Pages

| Page | Who |
|---|---|
| Landing page | Public |
| Sign up, verify OTP, log in, forgot password | Public |
| Onboarding (profile, skills offered/wanted, first slots) | Student, first login |
| Dashboard | Student |
| Explore / search | Student |
| Public profile (`/u/[username]`) | Student |
| My profile and settings (profile, privacy, notifications, password, sessions) | Student |
| My skills | Student |
| My availability (list and calendar) | Student |
| Requests (incoming, outgoing, history) | Student |
| Request detail (timeline, chat, contact, feedback) | Participants only |
| Projects list, project detail, create project (P1) | Student |
| Notifications | Student |
| Admin: dashboard, users, skills, reports, audit log | Admin |

---

## 16. Demo script (what we show the judges)

1. **Sign up Student A** with a campus email, receive the OTP by email, verify it.
2. Student A completes onboarding: offers **React (Advanced)** and wants **UI Design**, then publishes **two slots** for tomorrow.
3. **Sign up Student B** (OTP verification again). B offers **UI Design** and wants **React**.
4. B opens **Matches for you** and sees A as a **perfect swap**. B opens A's profile and shows that **no email or phone is visible**.
5. B **requests a session** on one of A's slots.
6. *(Double booking.)* Student C requests the **same slot**. A accepts B; C's request is **automatically declined**, and booking the slot again is blocked.
7. *(Authorization.)* B tries to accept their own request through the API and gets **403 Forbidden**.
8. A **accepts** → status changes to **Accepted**. A **shares contact** with B, and B can now see it inside this request only.
9. Meeting details confirmed → **Scheduled**.
10. A marks the session done, B confirms → **Completed**.
11. Both leave **feedback**. A's profile rating updates.
12. **Admin** logs in and shows the dashboard numbers, the skill demand insight and suspending a user.

---

## 17. Acceptance checklist

**Brief requirements**
- [ ] Profile with skills offered and wanted, with levels
- [ ] Search and filter by skill and level
- [ ] Availability slots: create, edit, delete
- [ ] Requested → Accepted → Scheduled → Completed, plus decline and cancel
- [ ] Feedback after completed sessions
- [ ] One slot can't be booked twice, including when two people try at the same moment
- [ ] Only the right person can perform each request action (checked on the server)
- [ ] Contact details are shared only with consent

**Authentication**
- [ ] Sign-up → OTP email → verified → logged in
- [ ] OTP expires, is single-use and is limited to 5 attempts
- [ ] Rate limits on login, OTP and resend
- [ ] Access and refresh tokens, with rotation and logout
- [ ] Forgot password through OTP
- [ ] Suspended or unverified users are blocked at the API

---

## 18. Out of scope (for this build)

- Payments or paid tutoring
- Video calls inside the app (we link to Meet or Zoom instead)
- Mobile apps (the web app works well on mobile)
- Single sign-on with the university (SSO)
- Multiple campuses or institutions

---

## 19. Open questions

1. **Allowed email domains**: is there a single campus domain for the demo, or do we allow any email and add domain rules later?
2. **Completion**: is "one marks complete, the other confirms (auto after 48 hours)" acceptable, or should one side's confirmation be enough?
3. **Skill catalogue**: do we seed a fixed list for the demo (around 50 skills in 6 categories), or let students add any skill?
4. **Scope for the deadline**: which P1 features do we commit to? Suggested order: matching → contact consent and chat → blind feedback and reliability → calendar → project board → trust and safety.

---

## 20. Note for the tech phase: EmailJS and OTP

EmailJS is built mainly for sending email from the browser. For OTP, the **code must be generated and checked on the server**. If the browser sends the email, the code is visible in the page and anyone could skip verification. So in the tech plan we'll call the EmailJS **REST API from our server**, with the account's **private key**, after turning on the EmailJS setting that allows API calls from non-browser apps. Keys stay in `.env`. The details go in the tech design doc.
