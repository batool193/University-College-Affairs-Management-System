/**
 * Seed script — inserts one test account per role plus sample domain data.
 *
 * All IDs are deterministic so the script is safe to re-run (INSERT OR IGNORE).
 * ⚠️  If you changed the schema, delete sqlite.db and run db:setup first.
 *
 * Test credentials (all roles):  password = Test@1234
 */

import { randomBytes, scrypt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");

// Load .env.local
try {
  const env = readFileSync(join(rootDir, ".env.local"), "utf-8");
  for (const line of env.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [key, ...rest] = t.split("=");
    if (key && !process.env[key]) process.env[key] = rest.join("=");
  }
} catch {}

const scryptAsync = promisify(scrypt);

// Same algorithm and parameters as better-auth's @better-auth/utils/password
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scryptAsync(
    password.normalize("NFKC"),
    salt,
    64,
    { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }
  );
  return `${salt}:${key.toString("hex")}`;
}

// ─── Deterministic IDs ─────────────────────────────────────────────────────────
// Using fixed IDs means INSERT OR IGNORE keeps the script idempotent.

const ID = {
  // Users
  uAdmin:      "seed-user-admin-0000000000001",
  uSupervisor: "seed-user-supvr-0000000000001",
  uSupervisor5: "seed-user-supvr-0000000000002",
  uTeacher:    "seed-user-teach-0000000000001",
  uAssistant:  "seed-user-asst--0000000000001",
  uStudent:    "seed-user-stdnt-0000000000001",
  uStudent5:   "seed-user-stdnt-0000000000002",
  // Accounts
  aAdmin:      "seed-acct-admin-0000000000001",
  aSupervisor: "seed-acct-supvr-0000000000001",
  aSupervisor5: "seed-acct-supvr-0000000000002",
  aTeacher:    "seed-acct-teach-0000000000001",
  aAssistant:  "seed-acct-asst--0000000000001",
  aStudent:    "seed-acct-stdnt-0000000000001",
  aStudent5:   "seed-acct-stdnt-0000000000002",
  // Courses
  course1:     "seed-course-prog2-000000000001",  // برمجة 2
  course2:     "seed-course-db----000000000001",  // قواعد بيانات
  course3:     "seed-course-grad-000000000001",   // مشروع التخرج (year 5, software)
  // Course assistant assignment
  ca1:         "seed-ca-prog2-asst-00000000001",
  // Lectures
  lec1:        "seed-lec-prog2-001-00000000001",
  lec2:        "seed-lec-prog2-002-00000000001",
  lec3:        "seed-lec-db---001-00000000001",
  lec4:        "seed-lec-db---002-00000000001",
  // Assignments
  asn1:        "seed-asn-prog2-000000000000001",
  asn2:        "seed-asn-db----000000000000001",
  // Announcements
  ann1:        "seed-ann-teach-000000000000001",
  ann2:        "seed-ann-supvr-000000000000001",
  // Requests
  req1:        "seed-req-stdnt-000000000000001",
  reqHist1:    "seed-req-hist--000000000000001",
  // Schedule entries
  sch1:        "seed-sch-sun-prog2-0000000001",
  sch2:        "seed-sch-mon-db----0000000001",
  sch3:        "seed-sch-tue-prog2-0000000001",
  sch4:        "seed-sch-wed-grad--0000000001",
  // Availability
  avl1:        "seed-avl-teach-sun-000000001",
  avl2:        "seed-avl-teach-mon-000000001",
  avl3:        "seed-avl-teach-tue-000000001",
  avl4:        "seed-avl-asst--sun-000000001",
  avl5:        "seed-avl-asst--tue-000000001",
  // Notifications
  ntf1:        "seed-ntf-stdnt-000000000001",
  ntf2:        "seed-ntf-stdnt-000000000002",
};

const PASSWORD = "Test@1234";
const db = new DatabaseSync(process.env.DATABASE_URL ?? "sqlite.db");
// Store as Unix seconds (Drizzle mode:"timestamp" multiplies by 1000 when reading)
const now = Math.floor(Date.now() / 1000);

// Future dates for assignments (30 and 45 days ahead, in seconds)
const due1 = now + 30 * 24 * 60 * 60;
const due2 = now + 45 * 24 * 60 * 60;

// ─── Prepared statements ───────────────────────────────────────────────────────

const insertUser = db.prepare(`
  INSERT OR IGNORE INTO user
    (id, name, email, email_verified, role,
     student_id, academic_year, class_section, specialization, department,
     created_at, updated_at)
  VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertAccount = db.prepare(`
  INSERT OR IGNORE INTO account
    (id, user_id, account_id, provider_id, password, created_at, updated_at)
  VALUES (?, ?, ?, 'credential', ?, ?, ?)
`);

const insertCourse = db.prepare(`
  INSERT OR IGNORE INTO course
    (id, name, code, academic_year, semester, class_section, specialization, teacher_id, status, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
`);

const insertCourseAssistant = db.prepare(`
  INSERT OR IGNORE INTO course_assistant (id, course_id, assistant_id, created_at)
  VALUES (?, ?, ?, ?)
`);

const insertLecture = db.prepare(`
  INSERT OR IGNORE INTO lecture
    (id, course_id, title, description, file_url, created_by, created_at, updated_at)
  VALUES (?, ?, ?, ?, NULL, ?, ?, ?)
`);

const insertAssignment = db.prepare(`
  INSERT OR IGNORE INTO assignment
    (id, course_id, title, description, due_date, file_url, created_by, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)
`);

const insertAnnouncement = db.prepare(`
  INSERT OR IGNORE INTO announcement
    (id, title, content, author_id, author_role,
     target_type, target_year, target_section, target_course_id, target_semester, target_specialization,
     created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertRequest = db.prepare(`
  INSERT OR IGNORE INTO request
    (id, student_id, supervisor_id, category, type, fields_json, status,
     response_message, academic_year, class_section, specialization, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, 'new', NULL, ?, ?, ?, ?, ?)
`);

const insertRequestHistory = db.prepare(`
  INSERT OR IGNORE INTO request_status_history
    (id, request_id, status, note, changed_by, created_at)
  VALUES (?, ?, 'new', NULL, ?, ?)
`);

const insertScheduleEntry = db.prepare(`
  INSERT OR IGNORE INTO schedule_entry
    (id, academic_year, semester, class_section, specialization, day_of_week,
     start_time, end_time, course_id, teacher_id, assistant_id, room, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertAvailability = db.prepare(`
  INSERT OR IGNORE INTO availability (id, user_id, day_of_week, start_time, end_time, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const insertNotification = db.prepare(`
  INSERT OR IGNORE INTO notification
    (id, user_id, title, message, type, read, related_id, created_at)
  VALUES (?, ?, ?, ?, ?, 0, ?, ?)
`);

// ─── 1. Users ──────────────────────────────────────────────────────────────────

console.log("\nSeeding users…\n");

const USERS = [
  { id: ID.uAdmin,      acctId: ID.aAdmin,      name: "Admin User",       email: "admin@test.com",      role: "admin",      studentId: null, year: null,  section: null, specialization: null,     dept: null },
  { id: ID.uSupervisor, acctId: ID.aSupervisor, name: "Supervisor User",  email: "supervisor@test.com", role: "supervisor", studentId: null, year: "2",   section: null, specialization: null,     dept: null },
  { id: ID.uSupervisor5, acctId: ID.aSupervisor5, name: "Supervisor Year5 Software", email: "supervisor5@test.com", role: "supervisor", studentId: null, year: "5", section: null, specialization: "software", dept: null },
  { id: ID.uTeacher,    acctId: ID.aTeacher,    name: "Teacher User",     email: "teacher@test.com",    role: "teacher",    studentId: null, year: null,  section: null, specialization: null,     dept: "هندسة البرمجيات" },
  { id: ID.uAssistant,  acctId: ID.aAssistant,  name: "Assistant User",   email: "assistant@test.com",  role: "assistant",  studentId: null, year: null,  section: null, specialization: null,     dept: "هندسة البرمجيات" },
  { id: ID.uStudent,    acctId: ID.aStudent,    name: "Student User",     email: "student@test.com",    role: "student",    studentId: "2024001", year: "2", section: "A", specialization: null,     dept: null },
  { id: ID.uStudent5,   acctId: ID.aStudent5,   name: "Student Year5",    email: "student5@test.com",   role: "student",    studentId: "2020001", year: "5", section: "A", specialization: "software", dept: null },
];

for (const u of USERS) {
  const hash = await hashPassword(PASSWORD);
  insertUser.run(u.id, u.name, u.email, u.role, u.studentId, u.year, u.section, u.specialization, u.dept, now, now);
  insertAccount.run(u.acctId, u.id, u.id, hash, now, now);
  console.log(`  ✓  ${u.role.padEnd(12)}  ${u.email}`);
}

// ─── 2. Courses ────────────────────────────────────────────────────────────────

console.log("\nSeeding courses…\n");

insertCourse.run(ID.course1, "برمجة 2",          "CS201", "2", "1", "A", null,       ID.uTeacher, now, now);
insertCourse.run(ID.course2, "قواعد البيانات",   "CS202", "2", "1", "A", null,       ID.uTeacher, now, now);
insertCourse.run(ID.course3, "مشروع التخرج",     "CS501", "5", "1", "A", "software", ID.uTeacher, now, now);

console.log("  ✓  برمجة 2  (CS201)");
console.log("  ✓  قواعد البيانات  (CS202)");
console.log("  ✓  مشروع التخرج  (CS501, year 5, software)");

// Assign assistant to course 1
insertCourseAssistant.run(ID.ca1, ID.course1, ID.uAssistant, now);
console.log("  ✓  Assistant assigned to برمجة 2");

// ─── 3. Lectures ───────────────────────────────────────────────────────────────

console.log("\nSeeding lectures…\n");

insertLecture.run(ID.lec1, ID.course1, "المحاضرة الأولى: مراجعة أساسيات البرمجة",    "مقدمة ومراجعة شاملة لمواضيع البرمجة الأولى",       ID.uTeacher,   now, now);
insertLecture.run(ID.lec2, ID.course1, "المحاضرة الثانية: الدوال والإجراءات",         "شرح مفهوم الدوال وأنواعها وكيفية استدعائها",       ID.uAssistant, now, now);
insertLecture.run(ID.lec3, ID.course2, "المحاضرة الأولى: مقدمة في قواعد البيانات",   "تعريف قواعد البيانات ومزاياها وأنواعها",            ID.uTeacher,   now, now);
insertLecture.run(ID.lec4, ID.course2, "المحاضرة الثانية: نموذج الكيانات والعلاقات", "شرح مخطط ERD وكيفية تصميم قاعدة البيانات",         ID.uTeacher,   now, now);

console.log("  ✓  4 lectures (2 per course)");

// ─── 4. Assignments ────────────────────────────────────────────────────────────

console.log("\nSeeding assignments…\n");

insertAssignment.run(
  ID.asn1, ID.course1,
  "تمرين الدوال – الفصل الثالث",
  "حل التمرين الثالث من الفصل الرابع مع شرح خطوات الحل والتركيز على استخدام الدوال التكرارية.",
  due1, ID.uTeacher, now, now
);
insertAssignment.run(
  ID.asn2, ID.course2,
  "تصميم قاعدة بيانات – مشروع صغير",
  "تصميم ERD كامل لمشروع مكتبة صغيرة مع تحديد الكيانات والعلاقات والمفاتيح.",
  due2, ID.uTeacher, now, now
);

console.log("  ✓  2 assignments (1 per course)");

// ─── 5. Announcements ─────────────────────────────────────────────────────────

console.log("\nSeeding announcements…\n");

insertAnnouncement.run(
  ID.ann1,
  "إعلان هام بخصوص الامتحان العملي",
  "يُعلم الطلاب الكرام أنه سيتم إجراء امتحان عملي لمادة برمجة 2 يوم الخميس القادم في تمام الساعة العاشرة صباحاً. يرجى إحضار الحاسوب الشخصي.",
  ID.uTeacher, "teacher", "course", "2", "A", ID.course1, "1", null,
  now, now
);
insertAnnouncement.run(
  ID.ann2,
  "تنبيه لطلاب السنة الثانية",
  "يُذكَّر طلاب السنة الثانية بضرورة مراجعة المشرف الأكاديمي قبل نهاية الأسبوع الجاري للاطلاع على متطلبات الفصل الدراسي القادم.",
  ID.uSupervisor, "supervisor", "scope", "2", null, null, null, null,
  now, now
);

console.log("  ✓  2 announcements (teacher → course-targeted, supervisor → year-targeted)");

// ─── 6. Request ────────────────────────────────────────────────────────────────

console.log("\nSeeding requests…\n");

const sampleFields = JSON.stringify({
  fatherName: "User Father",
  department: "",
});

insertRequest.run(
  ID.req1,
  ID.uStudent,
  ID.uSupervisor,
  "official_document",
  "attendance-document",
  sampleFields,
  "2", "A", null,
  now, now
);
insertRequestHistory.run(ID.reqHist1, ID.req1, ID.uStudent, now);

console.log("  ✓  1 request (student → supervisor, وثيقة الدوام, status=new)");

// ─── 7. Schedule ───────────────────────────────────────────────────────────────

console.log("\nSeeding schedule entries…\n");

insertScheduleEntry.run(ID.sch1, "2", "1", "A", null,       "sunday",    "08:00", "10:00", ID.course1, ID.uTeacher, ID.uAssistant, "قاعة 101", now);
insertScheduleEntry.run(ID.sch2, "2", "1", "A", null,       "monday",    "10:00", "12:00", ID.course2, ID.uTeacher, null,          "قاعة 202", now);
insertScheduleEntry.run(ID.sch3, "2", "1", "A", null,       "tuesday",   "08:00", "10:00", ID.course1, ID.uTeacher, ID.uAssistant, "قاعة 101", now);
insertScheduleEntry.run(ID.sch4, "5", "1", "A", "software", "wednesday", "08:00", "10:00", ID.course3, ID.uTeacher, null,          "قاعة 301", now);

console.log("  ✓  4 schedule entries (Sun برمجة2, Mon DB, Tue برمجة2, Wed مشروع التخرج year 5)");

// ─── 8. Availability ──────────────────────────────────────────────────────────

console.log("\nSeeding availability…\n");

insertAvailability.run(ID.avl1, ID.uTeacher,   "sunday",    "08:00", "14:00", now);
insertAvailability.run(ID.avl2, ID.uTeacher,   "monday",    "08:00", "16:00", now);
insertAvailability.run(ID.avl3, ID.uTeacher,   "tuesday",   "08:00", "14:00", now);
insertAvailability.run(ID.avl4, ID.uAssistant, "sunday",    "08:00", "12:00", now);
insertAvailability.run(ID.avl5, ID.uAssistant, "tuesday",   "08:00", "12:00", now);

console.log("  ✓  Teacher: Sun/Mon/Tue");
console.log("  ✓  Assistant: Sun/Tue");

// ─── 9. Notifications ─────────────────────────────────────────────────────────

console.log("\nSeeding notifications…\n");

insertNotification.run(
  ID.ntf1, ID.uStudent,
  "إعلان جديد من الأستاذ",
  "تم نشر إعلان جديد: إعلان هام بخصوص الامتحان العملي",
  "new_announcement", ID.ann1, now
);
insertNotification.run(
  ID.ntf2, ID.uStudent,
  "إعلان جديد من المشرف",
  "تم نشر إعلان جديد: تنبيه لطلاب السنة الثانية",
  "new_announcement", ID.ann2, now
);

console.log("  ✓  2 notifications for student");

db.close();

console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Done! Test accounts (password: ${PASSWORD})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Role          Email                     Dashboard
────────────  ────────────────────────  ─────────────────────────
admin         admin@test.com            /admin/dashboard
supervisor    supervisor@test.com       /supervisor/dashboard  (year 2, general)
supervisor    supervisor5@test.com      /supervisor/dashboard  (year 5, software)
teacher       teacher@test.com          /teacher/dashboard
assistant     assistant@test.com        /assistant/dashboard
student       student@test.com          /student/dashboard
student       student5@test.com         /student/dashboard  (year 5, software)

Sample data inserted:
  • 3 courses  (CS201 برمجة 2, CS202 قواعد البيانات — year 2 sem 1 section A;
                CS501 مشروع التخرج — year 5 sem 1 section A, specialization software)
  • 4 lectures (2 per course)
  • 2 assignments with future due dates
  • 2 announcements (teacher + supervisor, targeting year 2)
  • 1 request   (student → supervisor, وثيقة الدوام, status=new)
  • 4 schedule entries (Sun/Mon/Tue year 2, Wed year 5)
  • 5 availability slots (teacher Sun/Mon/Tue, assistant Sun/Tue)
  • 2 notifications for student
`);
