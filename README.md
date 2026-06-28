# University Management Platform

A role-based university management web application built with Next.js. The platform provides separate dashboards for students, teachers, teaching assistants, academic supervisors, and administrators, and is delivered in Arabic (RTL).

---

## Technologies

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.3 (App Router, Webpack) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Authentication | Better Auth v1.6.13 (email + password) |
| ORM | Drizzle ORM v0.45.2 |
| Database | SQLite via Node.js built-in `node:sqlite` (v22.5+) |
| Icons | lucide-react |
| Forms | react-hook-form |

---

## User Roles and Permissions

Five roles are supported. Access to each dashboard is protected both client-side and server-side via `middleware.ts`.

| Role | Value | Dashboard |
|---|---|---|
| Student | `student` | `/student/dashboard` |
| Teacher | `teacher` | `/teacher/dashboard` |
| Teaching Assistant | `assistant` | `/assistant/dashboard` |
| Academic Supervisor | `supervisor` | `/supervisor/dashboard` |
| Administrator | `admin` | `/admin/dashboard` |

Role colors are centralised in `lib/roles.ts` using only explicit Tailwind classes (no dynamic class generation):

| Role | Badge / Background | Border |
|---|---|---|
| `student` | `bg-blue-100 text-blue-800` | `border-blue-200` |
| `teacher` | `bg-green-100 text-green-800` | `border-green-200` |
| `supervisor` | `bg-purple-100 text-purple-800` | `border-purple-200` |
| `admin` | `bg-red-100 text-red-800` | `border-red-200` |

Use the `<RoleBadge role="..." />` component (`components/role-badge.tsx`) to display a role pill anywhere in the UI.

---

## Features

### Student
- Personal dashboard: live announcements, today's schedule, upcoming assignments
- Browse enrolled courses and view per-course content (lectures, extra files, external references)
- View and submit assignments (file upload); track submission status
- Submit academic requests in two categories:
  - **Official Documents** — attendance certificate, university-life document, grade upgrade, graduation notice, graduation certificate
  - **Academic Requests** — grade appeal, enrollment removal, registration stop, general request
- Track request status and receive in-app notifications on status changes
- View weekly/daily schedule
- View grades (displayed when entered by the teacher)
- Manage profile: update display name, change password

### Teacher
- Create and manage courses (code, academic year `"السنة الأولى"–"السنة الرابعة"`, semester, class section `A/B/C`)
- Add, edit, and delete per-course content: lectures (with optional file), extra materials, external references
- Post, edit, and delete announcements (scoped to a course, year, section, or all)
- Create, edit, and delete assignments with due dates and optional file attachment
- Grade submitted assignments and add feedback
- Assign teaching assistants to courses (per-course assistant management tab)
- Set and manage personal availability slots (day of week, start/end time)
- View semester schedule filtered by year and section

### Teaching Assistant
- Dashboard with counts for assigned courses and pending assignments
- View assigned courses and their full content (lectures, extra files, external references)
- Add, edit, and delete per-course content for assigned courses: lectures (with optional file), extra materials, external references
- Create, edit, and delete assignments for assigned courses with due dates and optional file attachment
- Grade and return feedback on student submissions
- Post, edit, and delete announcements for assigned courses
- Set and manage personal availability slots (day of week, start/end time)
- View personal teaching schedule (assigned timetable entries)

### Supervisor (Academic Advisor)
- Dashboard with live request statistics (new / in-progress / approved / rejected counts) and latest 5 requests
- Review student requests: view full request details including dynamic form fields
- Accept, reject, or mark requests as in-progress; add a notification message sent to the student
- Post, edit, and delete announcements (scoped to year, section, semester, or all)
- View semester schedule filtered by academic year and class section
- Upload schedule files (forwarded to administration for review)

### Admin
- System overview dashboard: total counts of students, teachers, supervisors, and assistants
- Add, edit, and delete supervisor accounts (with academic year assignment)
- Add, edit, and delete teacher accounts (with department assignment)
- Add, edit, and delete teaching assistant accounts (with department assignment)
- Generate semester schedules from teacher and assistant availability via a 3-step wizard:
  1. Select academic year, semester, and class section
  2. Choose which courses to include (or generate for all active courses)
  3. Review generated timetable with teacher and assistant names, then save to the database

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
Step 2 /auth/student/register/step2  →  Academic year ("السنة الأولى" – "السنة الرابعة")
                                        Class section (A / B / C)
Step 3 /auth/student/register/step3  →  Password (min 8 chars) + confirmation
                                     →  Creates account (role defaults to "student")
       /auth/student/register/success
```

Data is passed between steps via `sessionStorage` and cleared on success.

**Teachers, assistants, supervisors, and admins** are created by the admin only — there is no public registration for these roles.

**Server-side route protection** is enforced in `middleware.ts`. Every request to `/student/*`, `/teacher/*`, `/assistant/*`, `/supervisor/*`, or `/admin/*` is intercepted. The middleware fetches the session from `/api/auth/get-session` and redirects unauthenticated users to `/auth/student/login` and users whose role does not match to their own dashboard.

---

## Database Schema

Tables are defined in `lib/db/schema.ts` using Drizzle ORM. All timestamps are stored as Unix seconds (`integer({ mode: "timestamp" })`).

### Better Auth tables (managed by Better Auth)

| Table | Purpose |
|---|---|
| `user` | All accounts. Extends Better Auth with: `role`, `studentId`, `academicYear`, `major`, `classSection`, `department` |
| `session` | Active browser sessions (cascade-deleted with user) |
| `account` | OAuth / credential provider links |
| `verification` | Email verification tokens |

### Application tables

| Table | Purpose |
|---|---|
| `course` | Courses with `teacherId`, `academicYear`, `semester`, `classSection`, `status` |
| `course_assistant` | Many-to-many: assistants assigned to courses |
| `lecture` | Per-course lectures with optional `fileUrl` |
| `course_material` | Extra files uploaded to a course |
| `course_reference` | External URL references for a course |
| `assignment` | Assignments with `dueDate`, optional `fileUrl`, linked to a course |
| `assignment_submission` | Student submissions with `status` enum: `pending / submitted / graded / late / returned` |
| `announcement` | Announcements by teachers, supervisors, or assistants; scoped by `targetType` (`all / year / section / course / semester`) |
| `request` | Student academic requests with `category`, `type`, dynamic `fieldsJson`, `status` enum: `new / in_progress / approved / rejected`, `responseMessage`, and `supervisorId` |
| `schedule_entry` | Timetable rows with `academicYear`, `semester`, `classSection`, `dayOfWeek`, `startTime`, `endTime`, `courseId`, `teacherId`, optional `assistantId`, `room` |
| `availability` | Teacher and assistant availability slots: `userId`, `dayOfWeek`, `startTime`, `endTime` |
| `notification` | In-app notifications: `userId`, `title`, `message`, `type` enum (`general / request_update / assignment_feedback / new_announcement / new_assignment`), `read`, `relatedId` |

---

## File Upload System

Files are uploaded via `POST /api/upload` as multipart form data. The endpoint writes the file to `public/uploads/` and returns `{ url, name }`. The `url` field is stored in the relevant database column (e.g., `lecture.fileUrl`, `assignment.fileUrl`, `courseMaterial.fileUrl`).

The `public/uploads/` directory is served statically by Next.js. File names are prefixed with a timestamp to avoid collisions.

---

## Schedule System

Schedule entries live in the `schedule_entry` table. They can be:

- **Generated automatically** by the admin via the schedule generator at `/admin/dashboard/schedule-generator`. The generator reads teacher and assistant availability from the `availability` table and assigns time slots to active courses, checking for conflicts.
- **Viewed** by role:
  - Students: `GET /api/student/schedule` — entries matching their academic year and class section
  - Teachers: `GET /api/teacher/schedule` — entries where `teacherId` matches the logged-in teacher
  - Assistants: `GET /api/assistant/schedule` — entries where `assistantId` matches the logged-in assistant
  - Supervisors: `GET /api/supervisor/schedule?year=&section=&semester=` — full department schedule with filters

All schedule APIs translate `dayOfWeek` enum values to Arabic weekday names using `getArabicDayLabel()` from `lib/constants.ts`.

The current semester is set globally in `lib/constants.ts`:

```ts
export const CURRENT_SEMESTER = "1";
```

`lib/constants.ts` also exports `DAYS_OF_WEEK`, `DAY_LABELS_AR`, `DAY_ORDER`, `normalizeDayOfWeek()`, and `getArabicDayLabel()` used throughout the schedule system.

---

## Academic Year and Section Values

Academic year and class section values are standardised across the entire application:

| Field | Accepted values |
|---|---|
| `academicYear` | `"السنة الأولى"`, `"السنة الثانية"`, `"السنة الثالثة"`, `"السنة الرابعة"` |
| `classSection` | `"A"`, `"B"`, `"C"` |
| `semester` | `"1"`, `"2"` |

These values are used identically in: teacher course creation, student registration (step 2), admin schedule generator, and supervisor schedule viewer.

---

## API Routes

All API routes live under `app/api/`. Each role has its own namespace:

```
app/api/
├── auth/[...all]/          Better Auth catch-all
├── upload/                 File upload → public/uploads/
├── student/
│   ├── dashboard/          Dashboard stats + latest data
│   ├── courses/            List enrolled courses
│   ├── courses/[id]/       Course detail + content
│   ├── announcements/      Announcements visible to student
│   ├── assignments/        All assignments for enrolled courses
│   ├── assignments/[id]/submit/   Submit an assignment
│   ├── schedule/           Student's timetable
│   ├── notifications/      Notification list + mark-read
│   └── requests/           Submit and list own requests
├── teacher/
│   ├── dashboard/
│   ├── courses/            CRUD courses
│   ├── courses/[id]/
│   ├── courses/[id]/lectures/
│   ├── courses/[id]/extra-files/
│   ├── courses/[id]/references/
│   ├── courses/[id]/assistants/   Assign / remove assistants from a course
│   ├── assignments/        CRUD assignments across courses
│   ├── assignments/[id]/
│   ├── assignments/[id]/grade/
│   ├── announcements/      CRUD announcements
│   ├── announcements/[id]/
│   ├── availability/       CRUD availability slots
│   └── schedule/           Teacher's timetable
├── assistant/
│   ├── dashboard/
│   ├── courses/            Assigned courses
│   ├── courses/[id]/
│   ├── courses/[id]/lectures/     Add lectures (requires courseAssistant link)
│   ├── courses/[id]/extra-files/  Add extra files (requires courseAssistant link)
│   ├── courses/[id]/references/   Add references (requires courseAssistant link)
│   ├── assignments/        CRUD assignments for assigned courses
│   ├── assignments/[id]/
│   ├── assignments/[id]/grade/
│   ├── announcements/      CRUD announcements
│   ├── announcements/[id]/
│   ├── availability/       CRUD availability slots
│   └── schedule/           Assistant's timetable
├── supervisor/
│   ├── dashboard/          Request stats + latest items
│   ├── requests/           List all requests assigned to supervisor
│   ├── requests/[id]/      Request detail + PATCH to update status
│   ├── announcements/      CRUD announcements
│   ├── announcements/[id]/
│   └── schedule/           Full department schedule with filters
└── admin/
    ├── dashboard/          User count stats
    ├── users/              List users by role + create new user
    ├── users/[id]/         GET / PUT / DELETE a user
    └── schedule-generator/ Generate schedule from availability (GET options, POST generate+save)
```

---

## Folder Structure

```
├── app/
│   ├── api/                 All API routes (see above)
│   ├── admin/               Admin layout + dashboard pages
│   │   └── dashboard/
│   │       ├── supervisors/       List + CRUD supervisors
│   │       ├── teachers/          List + CRUD teachers
│   │       ├── assistants/        List + CRUD assistants
│   │       └── schedule-generator/ 3-step schedule generation wizard
│   ├── auth/student/        Login, register (3 steps + success), forgot password
│   ├── choose-role/         Role selection landing page
│   ├── student/             Student layout + all student pages
│   ├── supervisor/          Supervisor layout + all supervisor pages
│   ├── teacher/             Teacher layout + all teacher pages
│   │   └── dashboard/
│   │       ├── courses/[id]/      Course detail (tabs: lectures, files, refs, assistants)
│   │       ├── availability/      Manage personal availability
│   │       └── schedule/          Personal timetable view
│   ├── assistant/           Assistant layout + all assistant pages
│   │   └── dashboard/
│   │       ├── courses/[id]/                  Course detail (view only)
│   │       ├── courses/[id]/lectures/new/     Add a lecture
│   │       ├── courses/[id]/extra-files/new/  Upload an extra file
│   │       ├── courses/[id]/references/new/   Add an external reference
│   │       ├── assignments/new/               Create an assignment
│   │       ├── assignments/[id]/edit/         Edit an assignment
│   │       ├── availability/                  Manage personal availability
│   │       └── schedule/                      Personal timetable view
│   ├── layout.tsx           Root layout (fonts, metadata, RTL)
│   └── page.tsx             Public landing page (fixed background image + scroll sections)
│
├── components/
│   ├── ui/                  shadcn/ui primitives (button, card, dialog, etc.)
│   ├── role-badge.tsx       Role colour pill component
│   ├── student/
│   │   └── notification-bell.tsx
│   ├── DailySchedule.tsx    Today's schedule component
│   ├── WeeklySchedule.tsx   Full week schedule component
│   └── RequestFields.tsx    Dynamic request detail renderer
│
├── hooks/
│   └── use-mobile.ts        Mobile breakpoint hook
│
├── lib/
│   ├── auth.ts              Better Auth server config (sqlite adapter, additionalFields, session)
│   ├── auth-client.ts       Better Auth browser client (createAuthClient)
│   ├── constants.ts         App-wide constants: CURRENT_SEMESTER, DAYS_OF_WEEK, DAY_LABELS_AR,
│   │                        DAY_ORDER, normalizeDayOfWeek(), getArabicDayLabel()
│   ├── roles.ts             Role types, color config, dashboard map, route guards
│   ├── utils.ts             cn() helper (clsx + tailwind-merge)
│   └── db/
│       ├── index.ts         Drizzle instance (sqlite-proxy + node:sqlite)
│       └── schema.ts        All table definitions
│
├── scripts/
│   ├── setup-db.mjs         Creates all tables via node:sqlite directly (no driver needed)
│   └── seed.mjs             Inserts one test account per role
│
├── public/
│   ├── images/              Static images (bg1.jpg used as fixed full-page background)
│   └── uploads/             Uploaded files (created at runtime, gitignored)
│
├── middleware.ts            Server-side route protection
├── drizzle.config.ts        Drizzle Kit config
├── next.config.ts           Next.js config (serverExternalPackages — does NOT include better-auth)
└── .env.local               Environment variables (git-ignored)
```

---

## Environment Variables

Create a `.env.local` file at the project root:

```dotenv
# SQLite database file path (relative to project root)
DATABASE_URL=sqlite.db

# Secret used to sign sessions — generate with:
#   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
BETTER_AUTH_SECRET=your-secret-here

# Full URL of the running app (no trailing slash)
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Installation

**Requirement:** Node.js v22.5 or later (uses the built-in `node:sqlite` module).

```bash
# 1. Clone the repository
git clone <repo-url>
cd GraduationProject-main

# 2. Install dependencies
npm install

# 3. Set up environment variables
#    Create .env.local and fill in the values shown above

# 4. Create database tables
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
npm run dev      # Development server (Webpack — Turbopack is disabled)
npm run build    # Production build
npm start        # Production server
npm run lint     # ESLint
```

---

## Database Setup and Migrations

Tables are created with a plain Node.js script that uses the built-in `node:sqlite` — no extra driver installation needed.

```bash
# Create all tables (run once before first use)
npm run db:setup
```

Drizzle Kit commands are also available:

```bash
npm run db:push      # Push schema directly to the database
npm run db:generate  # Generate SQL migration files
npm run db:migrate   # Run pending migration files
npm run db:studio    # Open Drizzle Studio (visual DB browser)
```

### Promoting a user to a different role

New registrations always receive the `student` role. To change a user's role, run this once from the project root:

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

Run the seed script once to create one ready-to-use account per role:

```bash
npm run db:seed
```

This inserts the following accounts into the database using the same password-hashing algorithm as Better Auth (`scrypt` via `node:crypto`):

| Role | Email | Password | Dashboard |
|---|---|---|---|
| Admin | admin@test.com | Test@1234 | /admin/dashboard |
| Supervisor | supervisor@test.com | Test@1234 | /supervisor/dashboard |
| Teacher | teacher@test.com | Test@1234 | /teacher/dashboard |
| Assistant | assistant@test.com | Test@1234 | /assistant/dashboard |
| Student | student@test.com | Test@1234 | /student/dashboard |

All accounts are immediately usable on the login page at `/auth/student/login`. The script is safe to re-run — it uses `INSERT OR IGNORE` so existing accounts are never duplicated.

---
---

<div dir="rtl">

# منصة إدارة الجامعة

تطبيق ويب لإدارة الجامعة مبني بـ Next.js، يوفر لوحات تحكم منفصلة للطلاب والأساتذة والمساعدين والمشرفين الأكاديميين والمديرين، بواجهة عربية كاملة من اليمين إلى اليسار.

---

## التقنيات المستخدمة

| الطبقة | التقنية |
|---|---|
| الإطار | Next.js 16.2.3 (App Router, Webpack) |
| اللغة | TypeScript 5 |
| التصميم | Tailwind CSS v4 + shadcn/ui |
| المصادقة | Better Auth v1.6.13 (بريد إلكتروني + كلمة مرور) |
| ORM | Drizzle ORM v0.45.2 |
| قاعدة البيانات | SQLite عبر وحدة Node.js المدمجة `node:sqlite` (v22.5+) |
| الأيقونات | lucide-react |
| النماذج | react-hook-form |

---

## أدوار المستخدمين والصلاحيات

يدعم النظام خمسة أدوار. الوصول إلى كل لوحة تحكم محمي من جهة العميل والخادم عبر `middleware.ts`.

| الدور | القيمة | لوحة التحكم |
|---|---|---|
| طالب | `student` | `/student/dashboard` |
| أستاذ | `teacher` | `/teacher/dashboard` |
| مساعد تدريسي | `assistant` | `/assistant/dashboard` |
| مشرف أكاديمي | `supervisor` | `/supervisor/dashboard` |
| مدير | `admin` | `/admin/dashboard` |

ألوان الأدوار مركزية في `lib/roles.ts` باستخدام فئات Tailwind الصريحة فقط:

| الدور | الشارة / الخلفية | الحدود |
|---|---|---|
| `student` | `bg-blue-100 text-blue-800` | `border-blue-200` |
| `teacher` | `bg-green-100 text-green-800` | `border-green-200` |
| `supervisor` | `bg-purple-100 text-purple-800` | `border-purple-200` |
| `admin` | `bg-red-100 text-red-800` | `border-red-200` |

استخدم مكوّن `<RoleBadge role="..." />` من `components/role-badge.tsx` في أي مكان لعرض شارة الدور.

---

## الميزات

### الطالب
- لوحة تحكم شخصية: إعلانات فورية، جدول اليوم، الوظائف القادمة
- تصفح المواد المسجلة وعرض محتوى كل مادة (محاضرات، ملفات إضافية، مراجع خارجية)
- عرض الوظائف وتسليمها (رفع ملف)؛ متابعة حالة التسليم
- تقديم الطلبات الأكاديمية وتتبعها في فئتين:
  - **الوثائق الرسمية** — وثيقة دوام، وثيقة حياة جامعية، ترقية علامة، إشعار تخرج، شهادة تخرج
  - **الطلبات الأكاديمية** — اعتراض، إزالة تسجيل، إيقاف تسجيل، طلب عام
- متابعة حالة الطلبات وتلقي إشعارات داخلية عند تحديث الحالة
- عرض الجدول الأسبوعي/اليومي
- عرض العلامات (تظهر بعد إدخالها من قِبل الأستاذ)
- إدارة الملف الشخصي: تعديل الاسم، تغيير كلمة المرور

### الأستاذ
- إنشاء المواد وإدارتها (رمز المادة، السنة الدراسية، الفصل، الشعبة)
- إضافة وتعديل وحذف محتوى كل مادة: محاضرات (مع ملف اختياري)، مواد إضافية، مراجع خارجية
- نشر الإعلانات وتعديلها وحذفها (مقيّدة بمادة أو سنة أو شعبة أو الكل)
- إنشاء الوظائف وتعديلها وحذفها مع تواريخ التسليم ومرفق اختياري
- تصحيح تسليمات الطلاب وإضافة الملاحظات
- إسناد المساعدين التدريسيين إلى المواد (تبويب إدارة المعيدين داخل تفاصيل المادة)
- إعداد وإدارة أوقات التفرغ الشخصية (يوم الأسبوع، وقت البداية والنهاية)
- عرض الجدول الدراسي الفصلي مفلتراً حسب السنة والشعبة

### المساعد التدريسي
- لوحة تحكم تعرض عدد المواد المسنَدة والوظائف المعلّقة
- عرض المواد المسنَدة ومحتواها الكامل (محاضرات، ملفات إضافية، مراجع خارجية)
- إضافة وتعديل وحذف محتوى المواد المسنَدة: محاضرات (مع ملف اختياري)، مواد إضافية، مراجع خارجية
- إنشاء الوظائف وتعديلها وحذفها للمواد المسنَدة مع تواريخ التسليم ومرفق اختياري
- تصحيح تسليمات الطلاب وإضافة الملاحظات
- نشر الإعلانات وتعديلها وحذفها للمواد المسندة
- إعداد وإدارة أوقات التفرغ الشخصية (يوم الأسبوع، وقت البداية والنهاية)
- عرض الجدول الدراسي الشخصي (صفوف الجدول المسنَدة له)

### المشرف الأكاديمي
- لوحة تحكم تعرض إحصائيات الطلبات الفورية (جديد / قيد المعالجة / مقبول / مرفوض) وآخر 5 طلبات
- مراجعة طلبات الطلاب: عرض تفاصيل الطلب الكاملة بما في ذلك الحقول الديناميكية
- قبول الطلبات أو رفضها أو وضعها قيد المعالجة مع إضافة رسالة إشعار تُرسل إلى الطالب
- نشر الإعلانات وتعديلها وحذفها (مقيّدة بسنة أو شعبة أو فصل أو الكل)
- عرض الجدول الدراسي مفلتراً حسب السنة والشعبة
- رفع ملفات الجدول (تُرسل إلى الإدارة للمراجعة)

### المدير
- لوحة تحكم عامة: إجمالي عدد الطلاب والأساتذة والمشرفين والمساعدين
- إضافة وتعديل وحذف حسابات المشرفين (مع تحديد السنة الدراسية)
- إضافة وتعديل وحذف حسابات الأساتذة (مع تحديد القسم)
- إضافة وتعديل وحذف حسابات المساعدين التدريسيين (مع تحديد القسم)
- توليد جداول دراسية من أوقات تفرغ الأساتذة والمساعدين عبر معالج من ثلاث خطوات:
  1. اختيار السنة الدراسية والفصل والشعبة
  2. تحديد المواد المطلوب جدولتها (أو توليد الجدول لجميع المواد النشطة)
  3. مراجعة الجدول المُولَّد مع أسماء الأساتذة والمساعدين، ثم حفظه في قاعدة البيانات

---

## تدفق المصادقة

جميع الأدوار تستخدم صفحة تسجيل دخول موحدة على المسار `/auth/student/login`. بعد تسجيل الدخول بنجاح، يُعاد توجيه المستخدم إلى لوحة التحكم المناسبة لدوره.

```
تسجيل الدخول (/auth/student/login)
  └── signIn.email()
        ├── دور = student    → /student/dashboard
        ├── دور = teacher    → /teacher/dashboard
        ├── دور = assistant  → /assistant/dashboard
        ├── دور = supervisor → /supervisor/dashboard
        └── دور = admin      → /admin/dashboard
```

**تسجيل الطالب الذاتي** يتم عبر 3 خطوات:

```
الخطوة 1 /auth/student/register/step1  →  الاسم الكامل، البريد الإلكتروني، الرقم الجامعي
الخطوة 2 /auth/student/register/step2  →  السنة الدراسية ("السنة الأولى" – "السنة الرابعة")
                                           الشعبة (A / B / C)
الخطوة 3 /auth/student/register/step3  →  كلمة المرور (8 أحرف كحد أدنى) + التأكيد
                                        →  إنشاء الحساب (الدور الافتراضي: "student")
          /auth/student/register/success
```

تُمرَّر البيانات بين الخطوات عبر `sessionStorage` وتُحذف عند الاكتمال.

**الأساتذة والمساعدون والمشرفون والمديرون** يُنشئهم المدير فقط — لا يوجد تسجيل عام لهذه الأدوار.

**حماية المسارات من جهة الخادم** تتم في `middleware.ts`. كل طلب إلى `/student/*` أو `/teacher/*` أو `/assistant/*` أو `/supervisor/*` أو `/admin/*` يُعترَض، ويُعاد توجيه المستخدمون غير المسجلين إلى `/auth/student/login` والمستخدمون الذين لا يملكون الدور المطلوب إلى لوحة التحكم الخاصة بهم.

---

## مخطط قاعدة البيانات

الجداول معرَّفة في `lib/db/schema.ts` باستخدام Drizzle ORM. جميع الطوابع الزمنية مخزّنة كثوانٍ Unix.

### جداول Better Auth

| الجدول | الغرض |
|---|---|
| `user` | جميع الحسابات. يُضاف إليه: `role`, `studentId`, `academicYear`, `major`, `classSection`, `department` |
| `session` | جلسات المتصفح النشطة (تُحذف تلقائياً مع المستخدم) |
| `account` | روابط مزوّدي المصادقة |
| `verification` | رموز التحقق من البريد الإلكتروني |

### جداول التطبيق

| الجدول | الغرض |
|---|---|
| `course` | المواد مع `teacherId` و`academicYear` و`semester` و`classSection` و`status` |
| `course_assistant` | علاقة كثير-بكثير: المساعدون المسنَدون لمادة |
| `lecture` | محاضرات كل مادة مع `fileUrl` اختياري |
| `course_material` | ملفات إضافية مرفوعة لمادة |
| `course_reference` | روابط مراجع خارجية لمادة |
| `assignment` | وظائف مع `dueDate` و`fileUrl` اختياري |
| `assignment_submission` | تسليمات الطلاب بحالة: `pending / submitted / graded / late / returned` |
| `announcement` | إعلانات الأساتذة والمشرفين والمساعدين؛ مقيّدة بـ `targetType` |
| `request` | طلبات الطلاب الأكاديمية مع `fieldsJson` و`status` و`responseMessage` و`supervisorId` |
| `schedule_entry` | صفوف الجدول الدراسي مع اليوم والوقت والمادة والأستاذ والمساعد الاختياري والقاعة |
| `availability` | أوقات تفرغ الأساتذة والمساعدين |
| `notification` | الإشعارات الداخلية لكل مستخدم |

---

## قيم السنة الدراسية والشعبة

قيم السنة الدراسية والشعبة موحَّدة في كامل التطبيق:

| الحقل | القيم المقبولة |
|---|---|
| `academicYear` | `"السنة الأولى"`، `"السنة الثانية"`، `"السنة الثالثة"`، `"السنة الرابعة"` |
| `classSection` | `"A"`، `"B"`، `"C"` |
| `semester` | `"1"`، `"2"` |

هذه القيم مستخدمة بشكل متطابق في: إنشاء الأستاذ للمواد، تسجيل الطالب (الخطوة 2)، مولّد الجدول للمدير، وعرض جدول المشرف.

---

## نظام رفع الملفات

يتم رفع الملفات عبر `POST /api/upload` كبيانات متعددة الأجزاء. تُكتب الملفات في `public/uploads/` ويُعاد `{ url, name }`. يُخزَّن `url` في عمود قاعدة البيانات المناسب.

---

## نظام الجدول الدراسي

يتحكم الفصل الدراسي الحالي بالإعداد الموجود في `lib/constants.ts`:

```ts
export const CURRENT_SEMESTER = "1";
```

كما تُصدِّر `lib/constants.ts` ثوابت الأيام: `DAYS_OF_WEEK`، `DAY_LABELS_AR`، `DAY_ORDER`، `normalizeDayOfWeek()`، و`getArabicDayLabel()`.

تتوفر نقاط API منفصلة للجدول لكل دور. يمكن **توليد** صفوف الجدول تلقائياً من خلال معالج المدير، أو إدراجها يدوياً في قاعدة البيانات.

---

## متغيرات البيئة

أنشئ ملف `.env.local` في جذر المشروع:

```dotenv
# مسار ملف SQLite (نسبي إلى جذر المشروع)
DATABASE_URL=sqlite.db

# مفتاح سري لتوقيع الجلسات
BETTER_AUTH_SECRET=your-secret-here

# الرابط الكامل للتطبيق (بدون شرطة مائلة في النهاية)
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## التثبيت

**المتطلب:** Node.js v22.5 أو أحدث.

```bash
# 1. استنساخ المستودع
git clone <repo-url>
cd GraduationProject-main

# 2. تثبيت الاعتماديات
npm install

# 3. إعداد متغيرات البيئة
#    أنشئ ملف .env.local وعبّئ القيم المذكورة أعلاه

# 4. إنشاء جداول قاعدة البيانات
npm run db:setup

# 5. (اختياري) إضافة حسابات الاختبار
npm run db:seed

# 6. تشغيل خادم التطوير
npm run dev
```

---

## تشغيل المشروع

```bash
npm run dev      # خادم التطوير (Webpack)
npm run build    # بناء الإنتاج
npm start        # خادم الإنتاج
npm run lint     # ESLint
```

---

## إعداد قاعدة البيانات

```bash
npm run db:setup     # إنشاء جميع الجداول (مرة واحدة)
npm run db:push      # رفع المخطط مباشرة
npm run db:generate  # توليد ملفات ترحيل SQL
npm run db:migrate   # تشغيل ملفات الترحيل
npm run db:studio    # فتح Drizzle Studio
```

### ترقية دور المستخدم

```bash
node -e "
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('sqlite.db');
db.prepare(\"UPDATE user SET role = ? WHERE email = ?\").run('admin', 'user@example.com');
db.close();
console.log('تم تحديث الدور.');
"
```

القيم المتاحة: `student`، `teacher`، `assistant`، `supervisor`، `admin`.

---

## حسابات الاختبار

```bash
npm run db:seed
```

| الدور | البريد الإلكتروني | كلمة المرور | لوحة التحكم |
|---|---|---|---|
| مدير | admin@test.com | Test@1234 | /admin/dashboard |
| مشرف | supervisor@test.com | Test@1234 | /supervisor/dashboard |
| أستاذ | teacher@test.com | Test@1234 | /teacher/dashboard |
| مساعد | assistant@test.com | Test@1234 | /assistant/dashboard |
| طالب | student@test.com | Test@1234 | /student/dashboard |

السكريبت آمن للتشغيل المتكرر — يستخدم `INSERT OR IGNORE` فلا تتكرر الحسابات.

---


</div>
