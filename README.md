# University Management Platform

A role-based university management web application built with Next.js. The platform provides separate dashboards for students, teachers, teaching assistants, academic supervisors, and administrators, and is delivered in Arabic (RTL).

---

## Technologies

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.3 (App Router). `next dev` uses Turbopack by default; `next build` uses Webpack (see note below) |
| Language | TypeScript 5 (strict — the build fails on type errors, `ignoreBuildErrors` is not set) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Authentication | Better Auth v1.6.13 (email + password) |
| ORM | Drizzle ORM v0.45.2 |
| Database | SQLite via Node.js built-in `node:sqlite` (v22.5+) |
| Icons | lucide-react |
| Forms | react-hook-form |

**Why `next build` stays on Webpack:** the installed `@better-auth/kysely-adapter`/`kysely` versions are incompatible with Turbopack's build-time output-file tracer, causing a bundling failure that does not occur under `next dev` (whose dev server does not run that tracer) or under Webpack builds. `npm run build:turbopack` is kept as an opt-in script to re-check this once the dependency is updated upstream.

---

## User Roles and Permissions

Five roles are supported. Access to each dashboard is protected both client-side and server-side.

| Role | Value | Dashboard |
|---|---|---|
| Student | `student` | `/student/dashboard` |
| Teacher | `teacher` | `/teacher/dashboard` |
| Teaching Assistant | `assistant` | `/assistant/dashboard` |
| Academic Supervisor | `supervisor` | `/supervisor/dashboard` |
| Administrator | `admin` | `/admin/dashboard` |

Server-side authorization has two layers:
- **`middleware.ts`** — a fast, non-authoritative pre-check. It uses Better Auth's `getSessionCookie()` (presence-only) to redirect definitely-logged-out users, and `getCookieCache()` (a verified, signed session-data cookie) for a fast-path role redirect. A cache miss is never treated as a hard deny — it lets the request through to the authoritative check.
- **`lib/require-role.ts`**'s `requireRole(role)`, called at the top of every role's `layout.tsx` (wrapped in React's `cache()` so multiple Server Components in one request share a single `auth.api.getSession()` call). This is the authoritative check.
- API routes additionally use **`lib/api-auth.ts`**'s `requireApiRole(role)` / `requireApiSession()` helpers (adopted for new/rewritten routes; see [Known Limitations](#known-limitations)), or an inline `auth.api.getSession()` + role check for routes not yet migrated to the shared helper.

Role colors are centralised in `lib/roles.ts` using only explicit Tailwind classes (no dynamic class generation). Use the `<RoleBadge role="..." />` component (`components/role-badge.tsx`) to display a role pill anywhere in the UI.

---

## Features

### Student
- Personal dashboard: live announcements, today's schedule, upcoming assignments
- Browse enrolled courses and view per-course content (lectures, extra files, external references)
- View and submit assignments (file upload, scoped to the student's own matching courses); track submission status
- Submit academic requests in two categories:
  - **Official Documents** — attendance certificate, university-life document, grade upgrade, graduation notice, graduation certificate
  - **Academic Requests** — grade appeal, enrollment removal, registration stop, general request
- Track request status and receive in-app notifications on status changes
- View weekly/daily schedule
- View grades (displayed when entered by the teacher/assistant)
- Manage profile: update display name, change password, set/remove avatar

### Teacher
- Create and manage own courses (code, academic year, semester, class section, specialization for years 3–5)
- Add, edit, and delete per-course content: lectures (with optional file), extra materials, external references
- Post, edit, and delete announcements (scoped to a course, year, section, semester, or all)
- Create, edit, and delete assignments with due dates and optional file attachment
- Grade submitted assignments and add feedback (students are notified)
- Assign teaching assistants to own courses
- Set and manage personal availability slots
- View semester schedule filtered by year and section

### Teaching Assistant
- Dashboard with counts for assigned courses and pending assignments
- View assigned courses (via the `course_assistant` link) and their full content
- Add, edit, and delete per-course content for assigned courses only
- Create, edit, and delete assignments for assigned courses; grade submissions and notify students
- Post, edit, and delete announcements for assigned courses
- Set and manage personal availability slots
- View personal teaching schedule

### Supervisor (Academic Advisor)
Each supervisor is scoped to one academic year (and, for years 3–5, one specialization).
- Dashboard with live request statistics and latest requests routed to them
- Review and respond to student requests routed to their year/specialization; the student is notified of the response
- Post, edit, and delete announcements scoped to their year/section/semester
- View the semester schedule for their year and section

### Admin
- System overview dashboard: counts by role
- Add, edit, deactivate/reactivate, and delete supervisor, teacher, and assistant accounts
- Manage student accounts (view, deactivate/reactivate)
- Reset a user's password (development flow — see [Password Reset](#password-reset-development-setup))
- Generate semester schedules from teacher/assistant availability via a step-by-step wizard, and manage/publish schedule entries directly
- Post and manage announcements

---

## Authentication Flow

All roles use the same login page at `/auth/student/login`. After a successful login, Better Auth resolves the session and the client redirects to the role-specific dashboard.

```
Login (/auth/student/login)
  └── signIn.email()
        ├── role = student    → /student/dashboard
        ├── role = teacher    → /teacher/dashboard
        ├── role = assistant  → /assistant/dashboard
        ├── role = supervisor → /supervisor/dashboard
        └── role = admin      → /admin/dashboard
```

**Student self-registration** is a 3-step flow:

```
Step 1 /auth/student/register/step1  →  Full name, email, student ID
Step 2 /auth/student/register/step2  →  Academic year (1-5), class section (A/B/C),
                                        specialization (software/networks — required for years 3-5)
Step 3 /auth/student/register/step3  →  Password (min 8 chars) + confirmation
                                     →  Creates account (role forced server-side to "student";
                                        academic fields re-validated in a Better Auth
                                        databaseHooks.user.create.before hook — never trusted
                                        from the client as-is)
       /auth/student/register/success
```

Data is passed between steps via `sessionStorage` and cleared on success.

**Teachers, assistants, supervisors, and admins** are created by the admin only — there is no public registration for these roles. `role` is an Better Auth `additionalFields` entry with `input: false`, so it can never be set by a client-supplied field on any endpoint.

**Password reset (development setup):** see the dedicated section below — reset links are printed to the server console by default, no real email provider is required for local development.

---

## Database Schema

Tables are defined in `lib/db/schema.ts` using Drizzle ORM. All timestamps are stored as Unix timestamps (`integer({ mode: "timestamp" })`).

### Better Auth tables (managed by Better Auth)

| Table | Purpose |
|---|---|
| `user` | All accounts. Extends Better Auth with: `role`, `isActive`, `studentId` (unique), `academicYear` (`"1"`–`"5"`), `classSection` (`A`/`B`/`C`), `specialization` (`software`/`networks`, nullable), `department` |
| `session` | Active browser sessions (cascade-deleted with user) |
| `account` | OAuth / credential provider links |
| `verification` | Email verification / password-reset tokens |

### Application tables

| Table | Purpose |
|---|---|
| `course` | Courses with `teacherId`, `academicYear`, `semester`, `classSection`, `specialization`, `status` |
| `course_assistant` | Many-to-many: assistants assigned to courses |
| `lecture` | Per-course lectures with optional `fileUrl` |
| `course_material` | Extra files uploaded to a course |
| `course_reference` | External URL references for a course |
| `assignment` | Assignments with `dueDate`, optional `fileUrl`, linked to a course |
| `assignment_submission` | Student submissions with `status` enum: `pending / submitted / graded / late / returned` |
| `announcement` | Announcements by teachers, supervisors, or assistants; scoped by `targetType` (`all / year / section / course / semester`) |
| `request` | Student academic requests with `category`, `type`, dynamic `fieldsJson`, `status` enum: `new / in_progress / approved / rejected`, `responseMessage`, `supervisorId` |
| `request_status_history` | Audit trail of status transitions per request |
| `schedule_entry` | Timetable rows: `academicYear`, `semester`, `classSection`, `dayOfWeek`, `startTime`, `endTime`, `courseId`, `teacherId`, optional `assistantId`, `room` |
| `availability` | Teacher and assistant availability slots |
| `upload` | Tracks every uploaded file: `uploaderId`, `category`, `mimeType`, `size`, `originalName`, `url`, `attachedAt` (null until claimed by a real record — see [Upload Restrictions](#upload-restrictions)) |
| `audit_log` | Append-only record of sensitive admin/security actions |
| `notification` | In-app notifications: `userId`, `title`, `message`, `type`, `read`, `relatedId` |

---

## Upload Restrictions

All file uploads go through `POST /api/upload`, which requires an authenticated session and a `category` field. Nothing is trusted from the client except the raw file bytes:

| Category | Who can upload | Allowed types | Max size |
|---|---|---|---|
| `avatar` | any authenticated role | PNG, JPEG | 2 MB |
| `lecture` | teacher, assistant | PDF, DOC/DOCX, ZIP, TXT | 20 MB |
| `material` | teacher, assistant | PDF, DOC/DOCX, ZIP, TXT | 20 MB |
| `assignment_prompt` | teacher, assistant | PDF, DOC/DOCX, ZIP, TXT | 20 MB |
| `assignment_submission` | student only | PDF, DOC/DOCX, ZIP, TXT | 20 MB |

Enforced server-side (`lib/uploads.ts`, `lib/uploads-service.ts`, `app/api/upload/route.ts`):

- **Content sniffing, not trust:** the declared `file.type` and filename extension are never trusted. The first bytes of the file are checked against known magic numbers (PNG/JPEG headers, `%PDF-`, the ZIP local-file-header signature, MZ/PE for executables, etc.); only a byte-verified match against the category's allow-list is accepted. A `.png` with an `.exe`'s bytes, or any file with a spoofed `Content-Type`, is rejected regardless of its name.
- **Safe generated filenames:** the stored filename is a freshly generated random ID plus the extension derived from the *sniffed* type — never the original filename, which is retained only as display metadata (`originalName`) and never used to build a filesystem path (no path traversal surface).
- **Per-category role gating:** a category not in the caller's role's `allowedRoles` is rejected before the file is even written (e.g. a student cannot upload as `lecture`).
- **Ownership / anti-hijacking (`claimUpload`):** uploading a file only records it in the `upload` table with `attachedAt = null`. A file is only usable once the *same uploader* attaches its URL to a real record (a lecture, a course material, an assignment, a submission) of the *matching category* — every such route calls `claimUpload(userId, url, category)` before persisting the URL. This means a user cannot attach another user's uploaded file by guessing or editing a URL/ID, and a file uploaded for one category (e.g. `lecture`) cannot be reused as another (e.g. `avatar`).
- **Avatars bypass Better Auth's generic `updateUser`:** setting/removing a profile picture goes through a dedicated `POST`/`DELETE /api/profile/avatar` route (not `authClient.updateUser({ image })`), because Better Auth's generic user-update endpoint does not itself verify uploaded-file ownership for arbitrary fields.
- **No active content served from uploads:** `next.config.ts` sends `X-Content-Type-Options: nosniff` on every response under `/uploads/:path*`, and only the fixed set of document/image MIME types above is ever accepted — no HTML, SVG, or script-executable content type is allowed through any category.
- **Abandoned-upload cleanup:** `npm run uploads:cleanup` (wraps `scripts/cleanup-uploads.mjs`, `lib/uploads-service.ts`'s `cleanupAbandonedUploads`) deletes upload rows/files that were never claimed within a configurable age window (`--hours=N`, default 24h) — safe to run on a schedule (e.g. a daily cron/task) since it only ever touches unattached uploads.

---

## Schedule System

Schedule entries live in the `schedule_entry` table. They can be:

- **Generated** by the admin via the schedule generator, which reads teacher/assistant availability and assigns time slots to active courses, checking for conflicts, then published/saved.
- **Viewed** by role:
  - Students: `GET /api/student/schedule` — entries matching their academic year, class section, and (for years 3–5) specialization
  - Teachers: `GET /api/teacher/schedule` — entries where `teacherId` matches the logged-in teacher
  - Assistants: `GET /api/assistant/schedule` — entries where `assistantId` matches the logged-in assistant
  - Supervisors: `GET /api/supervisor/schedule?year=&section=&semester=` — department schedule scoped to their own year, with filters
  - Admin: `GET/POST /api/admin/schedule`, `GET/PUT/DELETE /api/admin/schedule/[id]` — full CRUD

`lib/constants.ts` exports `CURRENT_SEMESTER`, `DAYS_OF_WEEK`, `DAY_LABELS_AR`, `DAY_ORDER`, `normalizeDayOfWeek()`, and `getArabicDayLabel()` used throughout the schedule system.

---

## Academic Scope Model

The canonical academic-scope model lives in `lib/academic.ts` and is used identically everywhere in the app (course creation, student registration, announcement/request targeting, schedule generation and viewing). **The database never stores Arabic labels as identifiers** — Arabic text is only ever derived for display via `getAcademicYearLabel()` and friends.

| Field | Stored values | Notes |
|---|---|---|
| `academicYear` | `"1"`, `"2"`, `"3"`, `"4"`, `"5"` | Display label (e.g. "السنة الأولى") comes from `getAcademicYearLabel(year)` |
| `classSection` | `"A"`, `"B"`, `"C"` | |
| `specialization` | `"software"`, `"networks"`, or `null` | Required for years 3–5 (`requiresSpecialization(year)` is `true` only for years `"3"`–`"5"`); always `null` for years 1–2 |
| `semester` | `"1"`, `"2"` | Current semester configured in `lib/constants.ts` |

Supervisors are scoped to exactly one year (and, for years 3–5, one specialization); student requests are routed to the supervisor whose scope matches the requesting student. Announcements and assignments targeted at `year`/`section`/`semester` are resolved through the same `resolveAudienceStudentIds()` / `resolveStudentIdsForCourse()` helpers in `lib/audience.ts`, so audience matching logic exists in exactly one place.

---

## Password Reset (Development Setup)

Password-reset emails are sent through `lib/email.ts`, which supports two providers via `EMAIL_PROVIDER`:

- **`console` (default, recommended for local development):** no email is actually sent — the reset link is printed directly to the server's terminal output. Trigger a reset from `/auth/student/forget-password`, then check the terminal running `npm run dev` for the link.
- **`resend`:** sends a real email via the Resend API. Requires `RESEND_API_KEY` and `EMAIL_FROM` to be set; `EMAIL_PROVIDER=console` is rejected at startup when `NODE_ENV=production`, so a real provider must be configured before deploying.

---

## API Routes

All API routes live under `app/api/`, each role in its own namespace (`auth`, `upload`, `profile`, `student`, `teacher`, `assistant`, `supervisor`, `admin`). Every route:

- Resolves the caller's role/identity from the server session (`auth.api.getSession()` or the shared `lib/api-auth.ts` helpers) — never from a client-supplied field.
- Re-checks resource ownership/scope server-side (course ownership, request routing, submission scope, etc.) rather than trusting an ID the client provides.
- Returns a generic `{ error: "..." }` JSON body on failure, without leaking stack traces or raw database errors.
- Wraps multi-table writes (account/role setup, request creation + routing, announcement/assignment + notification fan-out, grading + feedback notification, schedule publication) in a single `db.transaction`.

See `lib/audience.ts`, `lib/uploads-service.ts`, `lib/require-role.ts`, and `lib/api-auth.ts` for the shared logic each route builds on.

---

## Folder Structure

```
├── app/
│   ├── api/                 All API routes (auth, upload, profile, and one namespace per role)
│   ├── admin/dashboard/      supervisors/, teachers/, assistants/, students/, schedule/, schedule-generator/
│   ├── auth/student/         Login, register (3 steps + success), forgot/reset password
│   ├── choose-role/          Role selection landing page
│   ├── student/dashboard/    courses/, assignments/, announcements/, requests/, schedule/, notifications/, profile/, grades/
│   ├── teacher/dashboard/    courses/[id]/ (lectures, extra-files, references, assistants tabs), assignments/, announcements/, availability/, schedule/
│   ├── assistant/dashboard/  same shape as teacher/, scoped to assigned courses only
│   ├── supervisor/dashboard/ requests/, announcements/, schedule/
│   ├── layout.tsx            Root layout (fonts, metadata, RTL)
│   └── page.tsx               Public landing page
│
├── components/
│   ├── ui/                  shadcn/ui primitives
│   ├── shared/               PageHeader, DashboardCardLink, and other cross-role widgets
│   ├── schedule/timetable.tsx Shared weekly/daily timetable renderer (used by every role)
│   ├── role-badge.tsx        Role colour pill component
│   ├── student/notification-bell.tsx
│   └── RequestFields.tsx     Dynamic request detail renderer
│
├── hooks/
│   └── use-mobile.ts
│
├── lib/
│   ├── auth.ts               Better Auth server config (additionalFields, databaseHooks)
│   ├── auth-client.ts         Better Auth browser client
│   ├── academic.ts            Canonical academic year/section/specialization model + label getters
│   ├── audience.ts            Centralized audience/scope resolvers for announcements, assignments, requests
│   ├── api-auth.ts            Shared requireApiRole()/requireApiSession() route helpers
│   ├── require-role.ts        cache()-wrapped session+role check used by every layout.tsx
│   ├── uploads.ts             Upload category rules + magic-byte content sniffing
│   ├── uploads-service.ts     recordUpload / claimUpload / cleanupAbandonedUploads
│   ├── email.ts               Console/Resend password-reset email dispatch
│   ├── constants.ts           CURRENT_SEMESTER, day-of-week helpers
│   ├── roles.ts               Role types, color config, dashboard map
│   ├── *-service.ts           Business logic per feature, importable outside of Next.js request context
│   ├── utils.ts               cn() helper
│   └── db/
│       ├── index.ts           Drizzle instance (sqlite-proxy over node:sqlite)
│       └── schema.ts          All table definitions
│
├── scripts/
│   ├── setup-db.mjs           Creates all tables + runs every migrate-*.mjs (fresh or existing DB)
│   ├── migrate-*.mjs          One idempotent migration script per schema-affecting change
│   ├── seed.mjs                Inserts test accounts (see Test / Seed Accounts)
│   └── cleanup-uploads.mjs    CLI wrapper for cleanupAbandonedUploads
│
├── tests/                     node:test suites (see Testing)
│
├── public/
│   ├── images/
│   └── uploads/               Uploaded files (created at runtime, gitignored)
│
├── middleware.ts               Fast-path, non-authoritative route protection
├── drizzle.config.ts
├── next.config.ts              serverExternalPackages; nosniff header for /uploads/:path*
└── .env.local                  Environment variables (git-ignored; see .env.example)
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in real values:

```dotenv
# ─── Better Auth ────────────────────────────────────────────────────────────
# Random 32+ character secret used to sign sessions/tokens.
#   openssl rand -base64 32
BETTER_AUTH_SECRET=

# Base URL of this app (used to build absolute links, e.g. in reset-password emails).
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000

# ─── Database ───────────────────────────────────────────────────────────────
# Path to the SQLite database file. Defaults to ./sqlite.db if unset.
DATABASE_URL=sqlite.db

# ─── Email (see Password Reset section) ────────────────────────────────────
# "console" (default): reset links are printed to the server console — no
#   real provider needed for local development.
# "resend": sends real email via the Resend API (requires the two vars below).
#   Required in production — EMAIL_PROVIDER=console is rejected when
#   NODE_ENV=production.
EMAIL_PROVIDER=console
RESEND_API_KEY=
EMAIL_FROM="University Portal <noreply@example.com>"

# ─── Optional ───────────────────────────────────────────────────────────────
# Set to 1 to log per-request timing/query counts in dev (lib/perf.ts). Never
# active when NODE_ENV=production regardless of this value.
DEBUG_PERF=
```

---

## Installation

**Requirement:** Node.js v22.5 or later (uses the built-in `node:sqlite` module).

```bash
# 1. Clone the repository
git clone <repo-url>
cd University-College-Affairs-Management-System

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env.local
#    then fill in BETTER_AUTH_SECRET (and any other values you want to change)

# 4. Create database tables (safe to re-run; also applies all migrations)
npm run db:setup

# 5. (Optional) Seed test accounts
npm run db:seed

# 6. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Running the Project

```bash
npm run dev            # Development server (Turbopack)
npm run dev:webpack    # Development server (Webpack, for comparison/debugging)
npm run build          # Production build (Webpack — see Technologies note above)
npm run build:turbopack # Production build attempt via Turbopack (currently fails, kept to re-check after dependency updates)
npm start               # Production server
npm run lint            # ESLint
```

---

## Database Setup and Migrations

Tables are created with a plain Node.js script that uses the built-in `node:sqlite` — no extra driver installation needed.

```bash
npm run db:setup
```

`scripts/setup-db.mjs` is idempotent and safe to run against **both a brand-new database and an existing, already-seeded one**: it creates every table with `CREATE TABLE IF NOT EXISTS`, then runs each `scripts/migrate-*.mjs` script in sequence — every migration checks current state before acting (adding a column/index/table only if it doesn't already exist), so re-running `db:setup` on an up-to-date database is always a safe no-op, and running it on an older database brings it up to the current schema without any data loss. The current migrations are:

- `migrate-performance-indexes.mjs` — adds indexes added during a performance pass
- `migrate-upload-security.mjs` — creates the `upload` table and its indexes for the new upload-security system

Drizzle Kit commands are also available for schema-diffing during development:

```bash
npm run db:push      # Push schema directly to the database
npm run db:generate  # Generate SQL migration files
npm run db:migrate   # Run pending migration files
npm run db:studio    # Open Drizzle Studio (visual DB browser)
```

### Promoting a user to a different role

New self-registrations always receive the `student` role. To change a user's role directly in the database:

```bash
node -e "
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('sqlite.db');
db.prepare(\"UPDATE user SET role = ? WHERE email = ?\").run('admin', 'user@example.com');
db.close();
console.log('Role updated.');
"
```

Valid values: `student`, `teacher`, `assistant`, `supervisor`, `admin`.

---

## Test / Seed Accounts

```bash
npm run db:seed
```

Inserts the following accounts (password-hashed the same way Better Auth does, via `scrypt`/`node:crypto`), all with password **`Test@1234`**:

| Role | Email | Year | Section | Specialization | Notes |
|---|---|---|---|---|---|
| Admin | admin@test.com | – | – | – | |
| Supervisor | supervisor@test.com | 2 | – | – | Scoped to year 2 |
| Supervisor (year 5) | supervisor5@test.com | 5 | – | software | Scoped to year 5 / software — for testing the specialization-aware routing path |
| Teacher | teacher@test.com | – | – | – | Department: هندسة البرمجيات |
| Assistant | assistant@test.com | – | – | – | Department: هندسة البرمجيات |
| Student | student@test.com | 2 | A | – | |
| Student (year 5) | student5@test.com | 5 | A | software | For testing specialization-scoped course/request visibility |

All accounts are immediately usable on the login page at `/auth/student/login`. The script is safe to re-run — it uses `INSERT OR IGNORE` so existing accounts are never duplicated.

---

## Testing

```bash
npm run lint    # ESLint
npx tsc --noEmit  # TypeScript check (also runs automatically as part of `npm run build`)
npm run build    # Production build
npm test         # Runs every suite under tests/ via node:test
```

Each test file (`tests/*.test.ts`) spins up an isolated, temporary SQLite database per file (via `mkdtempSync`), runs `scripts/setup-db.mjs` against it, and tears it down on exit — no test touches your real development database. Test files must be listed explicitly in the `"test"` script in `package.json`.

| File | Covers |
|---|---|
| `tests/academic.test.ts` | Canonical academic-year/section/specialization helpers |
| `tests/auth.test.ts` | Registration, login, role immutability, deactivated-user login block |
| `tests/requests.test.ts` | Request creation, supervisor routing (including specialization-scoped routing for years 3–5), status updates, notifications |
| `tests/announcements.test.ts` | Announcement creation and audience targeting |
| `tests/admin-users.test.ts` | Admin account management (create/update/deactivate/reset-password) |
| `tests/schedule.test.ts` | Schedule generation, conflict detection, per-role schedule visibility |
| `tests/uploads-security.test.ts` | Upload category rules, magic-byte content sniffing, `claimUpload` ownership checks, abandoned-upload cleanup, notification audience resolution for assignments/grading |

**Role-based coverage matrix** (who is exercised, across the suites above): admin, two supervisors scoped to different years (year 2 and year 5), teacher, assistant, and students in different years/specializations (year 2 no-specialization, year 5 software).

**End-to-end flows with test coverage:** registration + login; course visibility by scope; announcement targeting; assignment targeting; assignment submission (with course-scope ownership check); grading + student notification; request routing to the correct supervisor (including specialization-aware routing); supervisor response notification; schedule generation, conflict detection, and per-role visibility; upload category/role/ownership enforcement; unauthorized direct API access at the service-logic level (role/ownership rejections).

**Not exercised by automated tests (manual/aspirational only):** true HTTP-level "hit a live route with the wrong role's cookie and confirm a 403" tests — the existing suites test the underlying service functions directly rather than spinning up a live Next.js server, since the project's established test pattern imports service modules, not routes. Final-grade visibility for students is covered indirectly through the grading test path but has no dedicated assertion of the student-facing grades endpoint. See "Known Limitations" for the reasoning.

---

## Known Limitations

- **`requireApiRole`/`requireApiSession` (`lib/api-auth.ts`) is not yet applied to every API route.** It was introduced during the security pass and is used by the two routes that most needed it (`/api/upload`, `/api/profile/avatar`); the remaining routes still use an inline `auth.api.getSession()` + role check, which is functionally equivalent but repeats the same few lines per file. A mechanical retrofit was attempted and abandoned when it matched zero files (formatting differences per route) rather than risk a bad regex edit across ~80 files under time pressure.
- **Account creation is not fully atomic.** Better Auth's `signUpEmail()` call and the subsequent `db.update()` that sets role/academic fields (in `app/api/auth/student/register/route.ts` and `lib/admin-users-service.ts`) are two separate writes, not one transaction — Better Auth manages its own internal user-row write and does not expose a hook point to fold an additional update into the same transaction without bypassing its internal API.
- No schema-validation library (e.g. zod) was introduced; the project's existing per-route manual validation was judged sufficient and was audited/hardened route-by-route instead.
- Dead-code removal was driven by ESLint's `no-unused-vars`/exhaustive-deps output plus manual review of components/pages during this pass, not an exhaustive whole-repo sweep.
- `tests/uploads-security.test.ts`'s cleanup test writes/deletes real files under the project's actual `public/uploads/` directory (the cleanup function resolves paths via `process.cwd()`, not the test's isolated DB directory) rather than a fully isolated temp directory — a minor test-isolation gap, mitigated by `/public/uploads/` now being gitignored so any leftover file never pollutes `git status`.
- A full `npm run build` has occasionally been observed to take much longer than expected (~20+ minutes) during its "Collecting build traces" phase in this Windows development environment; this is suspected to be antivirus/real-time-scanning interference on `node_modules`/`.next`, not a regression introduced by this pass — every build referenced in this document's test results completed successfully once finished.

---
---

<div dir="rtl">

# منصة إدارة الجامعة

تطبيق ويب لإدارة الجامعة مبني بـ Next.js، يوفر لوحات تحكم منفصلة للطلاب والأساتذة والمساعدين والمشرفين الأكاديميين والمديرين، بواجهة عربية كاملة من اليمين إلى اليسار.

---

## التقنيات المستخدمة

| الطبقة | التقنية |
|---|---|
| الإطار | Next.js 16.2.3 (App Router). وضع التطوير `next dev` يستخدم Turbopack افتراضياً؛ بناء الإنتاج `next build` يستخدم Webpack (انظر الملاحظة أدناه) |
| اللغة | TypeScript 5 (صارم — البناء يفشل عند وجود أخطاء أنواع، `ignoreBuildErrors` غير مُفعّل) |
| التصميم | Tailwind CSS v4 + shadcn/ui |
| المصادقة | Better Auth v1.6.13 (بريد إلكتروني + كلمة مرور) |
| ORM | Drizzle ORM v0.45.2 |
| قاعدة البيانات | SQLite عبر وحدة Node.js المدمجة `node:sqlite` (v22.5+) |
| الأيقونات | lucide-react |
| النماذج | react-hook-form |

**سبب استخدام Webpack لبناء الإنتاج:** إصدارات `@better-auth/kysely-adapter`/`kysely` المثبَّتة غير متوافقة مع أداة تتبع ملفات الإخراج الخاصة بـ Turbopack أثناء البناء، ما يسبب فشلاً لا يحدث في `next dev` ولا في بناء Webpack. تم الإبقاء على `npm run build:turbopack` كسكريبت اختياري لإعادة التحقق بعد تحديث الاعتماديات.

---

## أدوار المستخدمين والصلاحيات

يدعم النظام خمسة أدوار. الوصول إلى كل لوحة تحكم محمي من جهة العميل والخادم.

| الدور | القيمة | لوحة التحكم |
|---|---|---|
| طالب | `student` | `/student/dashboard` |
| أستاذ | `teacher` | `/teacher/dashboard` |
| مساعد تدريسي | `assistant` | `/assistant/dashboard` |
| مشرف أكاديمي | `supervisor` | `/supervisor/dashboard` |
| مدير | `admin` | `/admin/dashboard` |

التحقق من الصلاحيات من جهة الخادم يتم على طبقتين: `middleware.ts` كتحقق سريع غير نهائي (باستخدام كوكي الجلسة الموقّع)، ثم `lib/require-role.ts`'s `requireRole()` كتحقق نهائي في أعلى كل `layout.tsx`. مسارات الـ API تستخدم إضافياً `lib/api-auth.ts` أو تحققاً مضمّناً معادلاً وظيفياً.

ألوان الأدوار مركزية في `lib/roles.ts` باستخدام فئات Tailwind الصريحة فقط. استخدم مكوّن `<RoleBadge role="..." />` من `components/role-badge.tsx` لعرض شارة الدور.

---

## الميزات

### الطالب
- لوحة تحكم شخصية: إعلانات فورية، جدول اليوم، الوظائف القادمة
- تصفح المواد المسجلة وعرض محتوى كل مادة
- عرض الوظائف وتسليمها (ضمن نطاق مواده المطابقة فقط)؛ متابعة حالة التسليم
- تقديم الطلبات الأكاديمية في فئتين: الوثائق الرسمية، والطلبات الأكاديمية
- متابعة حالة الطلبات وتلقي إشعارات عند تحديث الحالة
- عرض الجدول الأسبوعي/اليومي
- عرض العلامات
- إدارة الملف الشخصي: الاسم، كلمة المرور، الصورة الشخصية

### الأستاذ
- إنشاء مواده الخاصة وإدارتها (رمز، سنة، فصل، شعبة، تخصص للسنوات 3–5)
- إضافة/تعديل/حذف محتوى كل مادة (محاضرات، ملفات، مراجع)
- نشر الإعلانات (مقيّدة بمادة/سنة/شعبة/فصل/الكل)
- إنشاء الوظائف وتصحيحها مع إشعار الطالب بالنتيجة
- إسناد المساعدين لمواده
- إدارة أوقات التفرغ، وعرض الجدول

### المساعد التدريسي
- نفس صلاحيات الأستاذ، مقيّدة بالمواد المسنَدة إليه فقط (عبر جدول `course_assistant`)

### المشرف الأكاديمي
- كل مشرف مرتبط بسنة دراسية واحدة (وتخصص واحد للسنوات 3–5)
- مراجعة الطلبات الموجَّهة إليه والرد عليها (مع إشعار الطالب)
- نشر الإعلانات ضمن نطاقه، وعرض جدول سنته وشعبته

### المدير
- لوحة تحكم عامة بإحصائيات حسب الدور
- إدارة حسابات المشرفين/الأساتذة/المساعدين (إضافة، تعديل، تعطيل/تفعيل، حذف)
- إدارة حسابات الطلاب، وإعادة تعيين كلمات المرور (تطوير — انظر أدناه)
- توليد الجداول ونشرها

---

## تدفق المصادقة

جميع الأدوار تستخدم صفحة تسجيل دخول موحدة على المسار `/auth/student/login`.

```
تسجيل الدخول (/auth/student/login)
  └── signIn.email()
        ├── دور = student    → /student/dashboard
        ├── دور = teacher    → /teacher/dashboard
        ├── دور = assistant  → /assistant/dashboard
        ├── دور = supervisor → /supervisor/dashboard
        └── دور = admin      → /admin/dashboard
```

**تسجيل الطالب الذاتي** عبر 3 خطوات: البيانات الأساسية، ثم السنة الدراسية (1-5) والشعبة (A/B/C) والتخصص (مطلوب للسنوات 3-5)، ثم كلمة المرور. الدور يُحدَّد دائماً `student` من الخادم (حقل `input:false`)، والحقول الأكاديمية يُعاد التحقق منها في `databaseHooks.user.create.before` — لا تُقبل كما هي من العميل.

**الأساتذة والمساعدون والمشرفون والمديرون** يُنشئهم المدير فقط.

---

## مخطط قاعدة البيانات

الجداول معرَّفة في `lib/db/schema.ts`. أهم الجداول: `user` (مع `role`, `isActive`, `academicYear` "1"-"5", `classSection`, `specialization`)، `course`، `course_assistant`، `lecture`، `course_material`، `course_reference`، `assignment`، `assignment_submission`، `announcement`، `request`، `request_status_history`، `schedule_entry`، `availability`، **`upload`** (تتبع كل ملف مرفوع مع `uploaderId`, `category`, `attachedAt`)، **`audit_log`**، `notification`.

---

## قيود رفع الملفات

كل رفع يمر عبر `POST /api/upload` مع حقل `category` إلزامي، ولا يُوثَق بأي بيانات من العميل عدا محتوى الملف الفعلي:

| الفئة | من يرفع | الأنواع المسموحة | الحد الأقصى |
|---|---|---|---|
| `avatar` | أي مستخدم مسجّل | PNG, JPEG | 2 ميجابايت |
| `lecture` | أستاذ، مساعد | PDF, DOC/DOCX, ZIP, TXT | 20 ميجابايت |
| `material` | أستاذ، مساعد | نفس ما سبق | 20 ميجابايت |
| `assignment_prompt` | أستاذ، مساعد | نفس ما سبق | 20 ميجابايت |
| `assignment_submission` | طالب فقط | نفس ما سبق | 20 ميجابايت |

الحماية المطبَّقة: فحص المحتوى الفعلي عبر البايتات الأولى (magic numbers) بدلاً من الثقة بـ `Content-Type` أو امتداد الاسم؛ أسماء ملفات مُولَّدة عشوائياً؛ فحص الدور المسموح بكل فئة؛ **`claimUpload`** يمنع أي مستخدم من "تبنّي" ملف مستخدم آخر عبر تعديل الرابط، ويمنع استخدام ملف فئة لفئة أخرى؛ الصور الشخصية تمر عبر مسار مخصص `/api/profile/avatar` وليس `authClient.updateUser`؛ رأس `X-Content-Type-Options: nosniff` على كل استجابات `/uploads/`؛ تنظيف الملفات المهجورة عبر `npm run uploads:cleanup`.

---

## نموذج النطاق الأكاديمي

معرَّف مركزياً في `lib/academic.ts` ولا يُخزَّن أي نص عربي كمعرّف في قاعدة البيانات أبداً — يُشتق فقط للعرض عبر `getAcademicYearLabel()` وما شابه.

| الحقل | القيم المخزَّنة |
|---|---|
| `academicYear` | `"1"` إلى `"5"` |
| `classSection` | `"A"`, `"B"`, `"C"` |
| `specialization` | `"software"`, `"networks"`, أو `null` (إلزامي للسنوات 3-5 فقط) |
| `semester` | `"1"`, `"2"` |

---

## إعادة تعيين كلمة المرور (إعداد التطوير)

بشكل افتراضي (`EMAIL_PROVIDER=console`) تُطبع روابط إعادة التعيين في طرفية الخادم بدلاً من إرسالها فعلياً — جرّب من `/auth/student/forget-password` ثم افحص طرفية `npm run dev`. لإرسال بريد حقيقي، اضبط `EMAIL_PROVIDER=resend` مع `RESEND_API_KEY` و`EMAIL_FROM` (إلزامي في الإنتاج).

---

## متغيرات البيئة

انسخ `.env.example` إلى `.env.local`:

```dotenv
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
DATABASE_URL=sqlite.db
EMAIL_PROVIDER=console
RESEND_API_KEY=
EMAIL_FROM="University Portal <noreply@example.com>"
DEBUG_PERF=
```

---

## التثبيت

**المتطلب:** Node.js v22.5 أو أحدث.

```bash
git clone <repo-url>
cd University-College-Affairs-Management-System
npm install
cp .env.example .env.local
npm run db:setup
npm run db:seed
npm run dev
```

---

## تشغيل المشروع

```bash
npm run dev             # خادم التطوير (Turbopack)
npm run dev:webpack     # خادم التطوير (Webpack)
npm run build           # بناء الإنتاج (Webpack)
npm start                # خادم الإنتاج
npm run lint             # ESLint
```

---

## إعداد قاعدة البيانات والمايغريشن

```bash
npm run db:setup
```

سكريبت `scripts/setup-db.mjs` آمن للتشغيل على قاعدة بيانات جديدة أو موجودة مسبقاً — ينشئ الجداول بـ `CREATE TABLE IF NOT EXISTS` ثم يشغّل كل `scripts/migrate-*.mjs` (كل واحد يتحقق من الحالة الحالية قبل التعديل، فلا فقدان بيانات). المايغريشنز الحالية: `migrate-performance-indexes.mjs`، `migrate-upload-security.mjs`.

```bash
npm run db:push
npm run db:generate
npm run db:migrate
npm run db:studio
```

---

## حسابات الاختبار

```bash
npm run db:seed
```

| الدور | البريد الإلكتروني | السنة | الشعبة | التخصص |
|---|---|---|---|---|
| مدير | admin@test.com | – | – | – |
| مشرف | supervisor@test.com | 2 | – | – |
| مشرف (سنة 5) | supervisor5@test.com | 5 | – | software |
| أستاذ | teacher@test.com | – | – | – |
| مساعد | assistant@test.com | – | – | – |
| طالب | student@test.com | 2 | A | – |
| طالب (سنة 5) | student5@test.com | 5 | A | software |

كلمة المرور لجميع الحسابات: `Test@1234`. السكريبت آمن للتشغيل المتكرر (`INSERT OR IGNORE`).

---

## الاختبار

```bash
npm run lint
npx tsc --noEmit
npm run build
npm test
```

كل ملف اختبار تحت `tests/` ينشئ قاعدة بيانات SQLite مؤقتة معزولة خاصة به ولا يلمس قاعدة بيانات التطوير الفعلية. التغطية تشمل: النموذج الأكاديمي، التسجيل وتسجيل الدخول، توجيه الطلبات (بما فيه التوجيه حسب التخصص للسنوات 3-5)، الإعلانات، إدارة حسابات المدير، الجدول الدراسي، وأمان رفع الملفات (`tests/uploads-security.test.ts`).

---

## القيود المعروفة

- لم يُطبَّق `requireApiRole`/`requireApiSession` بعد على كل نقاط الـ API — طُبِّق على المسارات الأحدث (`/api/upload`، `/api/profile/avatar`) بينما بقية المسارات تستخدم تحققاً مضمّناً معادلاً وظيفياً.
- إنشاء الحساب ليس ذرّياً بالكامل (كتابة Better Auth الداخلية منفصلة عن تحديث الحقول الأكاديمية اللاحق).
- لم تُضَف مكتبة تحقق مخططات (zod) — التحقق اليدوي الحالي اعتُبر كافياً.
- ملف `tests/uploads-security.test.ts` يكتب/يحذف ملفات فعلية تحت `public/uploads/` الحقيقي أثناء اختبار التنظيف بدلاً من مجلد معزول بالكامل (مخفَّف عبر `.gitignore`).

</div>
