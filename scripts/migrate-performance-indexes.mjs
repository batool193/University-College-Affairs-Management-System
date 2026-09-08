/**
 * Performance audit — adds indexes for every WHERE/JOIN/ORDER BY pattern
 * found across the app's routes and services. Idempotent (CREATE INDEX IF
 * NOT EXISTS everywhere) — safe to run on a fresh database or an existing
 * one, and safe to re-run.
 *
 * Skips anything already covered by an existing UNIQUE index/constraint
 * (user.email, user.studentId, session.token, supervisor_scope_unique,
 * course_assistant_unique, schedule_entry_course_unique) — a second
 * non-unique index on the same leftmost column(s) would just be dead weight
 * SQLite has to maintain on every write for no query-planning benefit.
 *
 *   node scripts/migrate-performance-indexes.mjs
 */

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");

try {
  const env = readFileSync(join(rootDir, ".env.local"), "utf-8");
  for (const line of env.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [key, ...rest] = t.split("=");
    if (key && !process.env[key]) process.env[key] = rest.join("=");
  }
} catch {}

const dbPath = process.env.DATABASE_URL ?? "sqlite.db";
const db = new DatabaseSync(dbPath);

console.log(`Adding performance indexes in: ${dbPath}\n`);

// Each entry: [index name, table, column list]. Composite indexes list
// columns in the order actually filtered together in real queries (leftmost
// column must be the one every affected query filters on, per SQLite's
// leftmost-prefix rule).
const INDEXES = [
  // ─── Better Auth ──────────────────────────────────────────────────────
  ["idx_session_user_id", "session", "user_id"],
  ["idx_session_expires_at", "session", "expires_at"],
  ["idx_account_user_id", "account", "user_id"],
  ["idx_verification_identifier", "verification", "identifier"],
  // Covers plain role lookups (admin dashboard counts, role listings) AND
  // role+scope lookups (supervisor routing, audience resolution) via the
  // leftmost-prefix rule — no separate single-column role index needed.
  ["idx_user_role_scope", "user", "role, academic_year, class_section, specialization"],

  // ─── Courses ──────────────────────────────────────────────────────────
  ["idx_course_teacher_id", "course", "teacher_id"],
  ["idx_course_scope", "course", "academic_year, semester, specialization, class_section, status"],
  ["idx_course_assistant_assistant_id", "course_assistant", "assistant_id"],

  // ─── Course content ─────────────────────────────────────────────────────
  ["idx_lecture_course_id", "lecture", "course_id"],
  ["idx_course_material_course_id", "course_material", "course_id"],
  ["idx_course_reference_course_id", "course_reference", "course_id"],

  // ─── Announcements ──────────────────────────────────────────────────────
  ["idx_announcement_author_id", "announcement", "author_id"],
  ["idx_announcement_created_at", "announcement", "created_at"],
  ["idx_announcement_target", "announcement", "target_type, target_year, target_section, target_specialization, target_semester"],

  // ─── Assignments ────────────────────────────────────────────────────────
  ["idx_assignment_course_id", "assignment", "course_id"],
  ["idx_assignment_created_by", "assignment", "created_by"],
  ["idx_assignment_created_at", "assignment", "created_at"],
  ["idx_assignment_due_date", "assignment", "due_date"],

  // ─── Submissions ────────────────────────────────────────────────────────
  ["idx_submission_student_id", "assignment_submission", "student_id"],

  // ─── Requests ───────────────────────────────────────────────────────────
  ["idx_request_student_id", "request", "student_id"],
  ["idx_request_supervisor_status_created", "request", "supervisor_id, status, created_at"],

  // ─── Schedule ───────────────────────────────────────────────────────────
  ["idx_schedule_scope_day", "schedule_entry", "academic_year, semester, class_section, specialization, day_of_week"],
  ["idx_schedule_teacher_day", "schedule_entry", "teacher_id, day_of_week"],
  ["idx_schedule_assistant_day", "schedule_entry", "assistant_id, day_of_week"],

  // ─── Availability ───────────────────────────────────────────────────────
  ["idx_availability_user_day", "availability", "user_id, day_of_week"],

  // ─── Notifications ──────────────────────────────────────────────────────
  ["idx_notification_user_read_created", "notification", "user_id, read, created_at"],
  ["idx_notification_related_id", "notification", "related_id"],
];

for (const [name, table, columns] of INDEXES) {
  db.exec(`CREATE INDEX IF NOT EXISTS "${name}" ON "${table}"(${columns});`);
  console.log(`  ✓  ${name} on ${table}(${columns})`);
}

// One active submission per (assignment, student) — the submit route
// already implements this as a manual check-then-insert-or-update, which is
// a TOCTOU race under a concurrent double-submit; the unique index closes
// that gap at the database level instead of relying solely on app logic.
const dupSubmissions = db
  .prepare(
    `SELECT assignment_id, student_id, COUNT(*) AS c FROM assignment_submission
     GROUP BY assignment_id, student_id HAVING c > 1`
  )
  .all();

if (dupSubmissions.length > 0) {
  console.log(`\n⚠  ${dupSubmissions.length} duplicate (assignment_id, student_id) submission pair(s) found — unique index NOT created:`);
  for (const d of dupSubmissions) {
    console.log(`    assignment_id=${d.assignment_id} student_id=${d.student_id} (${d.c} rows)`);
  }
  console.log(`    Resolve these manually (keep the newest, delete the rest), then re-run this script.`);
} else {
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "assignment_submission_unique" ON "assignment_submission"(assignment_id, student_id);`);
  console.log(`  ✓  assignment_submission_unique index on (assignment_id, student_id) ensured`);
}

db.close();

console.log(`\nMigration finished.`);
