/**
 * Database setup script — creates all tables using node:sqlite (built-in, no dependencies).
 * Run once before starting the app: node scripts/setup-db.mjs
 *
 * ⚠️  If upgrading from an earlier schema, delete sqlite.db first so all tables
 *     are recreated with the correct constraints.
 */

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");

// Load .env.local
try {
  const envContent = readFileSync(join(rootDir, ".env.local"), "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [key, ...rest] = trimmed.split("=");
    if (key && !process.env[key]) {
      process.env[key] = rest.join("=");
    }
  }
} catch {
  // .env.local might not exist
}

const dbPath = process.env.DATABASE_URL ?? "sqlite.db";
const db = new DatabaseSync(dbPath);

console.log(`Setting up database at: ${dbPath}\n`);

// ─── Better Auth tables ────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "user" (
    "id"             TEXT    PRIMARY KEY NOT NULL,
    "name"           TEXT    NOT NULL,
    "email"          TEXT    NOT NULL UNIQUE,
    "email_verified" INTEGER NOT NULL DEFAULT 0,
    "image"          TEXT,
    "role"           TEXT    NOT NULL DEFAULT 'student'
                             CHECK (role IN ('student','teacher','supervisor','admin','assistant')),
    "is_active"      INTEGER NOT NULL DEFAULT 1,
    "student_id"     TEXT    UNIQUE,
    "academic_year"  TEXT    CHECK (academic_year IN ('1','2','3','4','5')),
    "class_section"  TEXT    CHECK (class_section IN ('A','B','C')),
    "specialization" TEXT    CHECK (specialization IN ('software','networks')),
    "department"     TEXT,
    "created_at"     INTEGER NOT NULL,
    "updated_at"     INTEGER NOT NULL
  );
`);
console.log("✓  user");

db.exec(`
  CREATE TABLE IF NOT EXISTS "session" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "user_id"     TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "expires_at"  INTEGER NOT NULL,
    "token"       TEXT    NOT NULL UNIQUE,
    "created_at"  INTEGER NOT NULL,
    "updated_at"  INTEGER NOT NULL,
    "ip_address"  TEXT,
    "user_agent"  TEXT
  );
`);
console.log("✓  session");

db.exec(`
  CREATE TABLE IF NOT EXISTS "account" (
    "id"                         TEXT    PRIMARY KEY NOT NULL,
    "user_id"                    TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "account_id"                 TEXT    NOT NULL,
    "provider_id"                TEXT    NOT NULL,
    "access_token"               TEXT,
    "refresh_token"              TEXT,
    "access_token_expires_at"    INTEGER,
    "refresh_token_expires_at"   INTEGER,
    "scope"                      TEXT,
    "id_token"                   TEXT,
    "password"                   TEXT,
    "created_at"                 INTEGER NOT NULL,
    "updated_at"                 INTEGER NOT NULL
  );
`);
console.log("✓  account");

db.exec(`
  CREATE TABLE IF NOT EXISTS "verification" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "identifier"  TEXT    NOT NULL,
    "value"       TEXT    NOT NULL,
    "expires_at"  INTEGER NOT NULL,
    "created_at"  INTEGER,
    "updated_at"  INTEGER
  );
`);
console.log("✓  verification");

// ─── Courses ───────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "course" (
    "id"             TEXT    PRIMARY KEY NOT NULL,
    "name"           TEXT    NOT NULL,
    "code"           TEXT,
    "academic_year"  TEXT    NOT NULL CHECK (academic_year IN ('1','2','3','4','5')),
    "semester"       TEXT    NOT NULL CHECK (semester IN ('1','2')),
    "class_section"  TEXT    CHECK (class_section IN ('A','B','C')),
    "specialization" TEXT    CHECK (specialization IN ('software','networks')),
    "teacher_id"     TEXT    NOT NULL REFERENCES "user"("id"),
    "status"         TEXT    NOT NULL DEFAULT 'active'
                             CHECK (status IN ('active','inactive')),
    "created_at"     INTEGER NOT NULL,
    "updated_at"     INTEGER NOT NULL
  );
`);
console.log("✓  course");

db.exec(`
  CREATE TABLE IF NOT EXISTS "course_assistant" (
    "id"           TEXT    PRIMARY KEY NOT NULL,
    "course_id"    TEXT    NOT NULL REFERENCES "course"("id") ON DELETE CASCADE,
    "assistant_id" TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "created_at"   INTEGER NOT NULL
  );
`);
console.log("✓  course_assistant");

// Defense in depth alongside the application-level duplicate check in
// app/api/teacher/courses/[id]/assistants/route.ts — an assistant can never
// be linked to the same course twice.
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS "course_assistant_unique"
  ON "course_assistant"(course_id, assistant_id);
`);
console.log("✓  course_assistant_unique index");

// ─── Course content ────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "lecture" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "course_id"   TEXT    NOT NULL REFERENCES "course"("id") ON DELETE CASCADE,
    "title"       TEXT    NOT NULL,
    "description" TEXT,
    "file_url"    TEXT,
    "created_by"  TEXT    NOT NULL REFERENCES "user"("id"),
    "created_at"  INTEGER NOT NULL,
    "updated_at"  INTEGER NOT NULL
  );
`);
console.log("✓  lecture");

db.exec(`
  CREATE TABLE IF NOT EXISTS "course_material" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "course_id"   TEXT    NOT NULL REFERENCES "course"("id") ON DELETE CASCADE,
    "title"       TEXT    NOT NULL,
    "file_url"    TEXT    NOT NULL,
    "created_by"  TEXT    NOT NULL REFERENCES "user"("id"),
    "created_at"  INTEGER NOT NULL
  );
`);
console.log("✓  course_material");

db.exec(`
  CREATE TABLE IF NOT EXISTS "course_reference" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "course_id"   TEXT    NOT NULL REFERENCES "course"("id") ON DELETE CASCADE,
    "title"       TEXT    NOT NULL,
    "url"         TEXT    NOT NULL,
    "created_by"  TEXT    NOT NULL REFERENCES "user"("id"),
    "created_at"  INTEGER NOT NULL
  );
`);
console.log("✓  course_reference");

// ─── Announcements ─────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "announcement" (
    "id"               TEXT    PRIMARY KEY NOT NULL,
    "title"            TEXT    NOT NULL,
    "content"          TEXT    NOT NULL,
    "author_id"        TEXT    NOT NULL REFERENCES "user"("id"),
    "author_role"      TEXT    NOT NULL
                               CHECK (author_role IN ('teacher','supervisor','assistant','admin')),
    "target_type"      TEXT    NOT NULL DEFAULT 'all'
                               CHECK (target_type IN ('all','scope','course')),
    "target_year"        TEXT  CHECK (target_year IN ('1','2','3','4','5')),
    "target_section"     TEXT  CHECK (target_section IN ('A','B','C')),
    "target_course_id"   TEXT  REFERENCES "course"("id"),
    "target_semester"    TEXT  CHECK (target_semester IN ('1','2')),
    "target_specialization" TEXT CHECK (target_specialization IN ('software','networks')),
    "created_at"       INTEGER NOT NULL,
    "updated_at"       INTEGER NOT NULL
  );
`);
console.log("✓  announcement");

// ─── Assignments ───────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "assignment" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "course_id"   TEXT    NOT NULL REFERENCES "course"("id") ON DELETE CASCADE,
    "title"       TEXT    NOT NULL,
    "description" TEXT,
    "due_date"    INTEGER,
    "file_url"    TEXT,
    "created_by"  TEXT    NOT NULL REFERENCES "user"("id"),
    "created_at"  INTEGER NOT NULL,
    "updated_at"  INTEGER NOT NULL
  );
`);
console.log("✓  assignment");

db.exec(`
  CREATE TABLE IF NOT EXISTS "assignment_submission" (
    "id"            TEXT    PRIMARY KEY NOT NULL,
    "assignment_id" TEXT    NOT NULL REFERENCES "assignment"("id") ON DELETE CASCADE,
    "student_id"    TEXT    NOT NULL REFERENCES "user"("id"),
    "file_url"      TEXT,
    "submitted_at"  INTEGER,
    "grade"         TEXT,
    "feedback"      TEXT,
    "status"        TEXT    NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending','submitted','graded','late','returned')),
    "created_at"    INTEGER NOT NULL,
    "updated_at"    INTEGER NOT NULL
  );
`);
console.log("✓  assignment_submission");

// ─── Requests ──────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "request" (
    "id"               TEXT    PRIMARY KEY NOT NULL,
    "student_id"       TEXT    NOT NULL REFERENCES "user"("id"),
    "supervisor_id"    TEXT    REFERENCES "user"("id"),
    "category"         TEXT    NOT NULL
                               CHECK (category IN ('official_document','academic_request')),
    "type"             TEXT    NOT NULL,
    "fields_json"      TEXT    NOT NULL DEFAULT '{}',
    "status"           TEXT    NOT NULL DEFAULT 'new'
                               CHECK (status IN ('new','in_progress','approved','rejected')),
    "response_message" TEXT,
    "academic_year"    TEXT    CHECK (academic_year IN ('1','2','3','4','5')),
    "class_section"    TEXT    CHECK (class_section IN ('A','B','C')),
    "specialization"   TEXT    CHECK (specialization IN ('software','networks')),
    "created_at"       INTEGER NOT NULL,
    "updated_at"       INTEGER NOT NULL
  );
`);
console.log("✓  request");

db.exec(`
  CREATE TABLE IF NOT EXISTS "request_status_history" (
    "id"           TEXT    PRIMARY KEY NOT NULL,
    "request_id"   TEXT    NOT NULL REFERENCES "request"("id") ON DELETE CASCADE,
    "status"       TEXT    NOT NULL
                           CHECK (status IN ('new','in_progress','approved','rejected')),
    "note"         TEXT,
    "changed_by"   TEXT    REFERENCES "user"("id"),
    "created_at"   INTEGER NOT NULL
  );
`);
console.log("✓  request_status_history");

// Exactly one active supervisor per (academic_year, specialization) scope.
// COALESCE normalizes NULL specialization (years 1-2) to '' so SQLite's
// per-row-distinct NULL handling doesn't silently allow duplicates there.
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS "supervisor_scope_unique"
  ON "user"(academic_year, COALESCE(specialization, ''))
  WHERE role = 'supervisor' AND is_active = 1;
`);
console.log("✓  supervisor_scope_unique index");

// ─── Schedule ──────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "schedule_entry" (
    "id"             TEXT    PRIMARY KEY NOT NULL,
    "academic_year"  TEXT    NOT NULL CHECK (academic_year IN ('1','2','3','4','5')),
    "semester"       TEXT    NOT NULL CHECK (semester IN ('1','2')),
    "class_section"  TEXT    NOT NULL CHECK (class_section IN ('A','B','C')),
    "specialization" TEXT    CHECK (specialization IN ('software','networks')),
    "day_of_week"    TEXT    NOT NULL
                             CHECK (day_of_week IN ('sunday','monday','tuesday','wednesday','thursday')),
    "start_time"     TEXT    NOT NULL,
    "end_time"       TEXT    NOT NULL,
    "course_id"      TEXT    NOT NULL REFERENCES "course"("id"),
    "teacher_id"     TEXT    NOT NULL REFERENCES "user"("id"),
    "assistant_id"   TEXT    REFERENCES "user"("id"),
    "room"           TEXT,
    "created_at"     INTEGER NOT NULL
  );
`);
console.log("✓  schedule_entry");

// The one-slot-per-course uniqueness index is created by
// migrate-schedule-integrity.mjs (invoked below) instead of here, since an
// upgrade from an older database may already contain duplicate rows per
// course that must be cleaned up first — creating the index unconditionally
// at this point would fail on any such existing database.

// ─── Availability ──────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "availability" (
    "id"           TEXT    PRIMARY KEY NOT NULL,
    "user_id"      TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "day_of_week"  TEXT    NOT NULL
                           CHECK (day_of_week IN ('sunday','monday','tuesday','wednesday','thursday')),
    "start_time"   TEXT    NOT NULL,
    "end_time"     TEXT    NOT NULL,
    "created_at"   INTEGER NOT NULL
  );
`);
console.log("✓  availability");

// ─── Notifications ─────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "notification" (
    "id"          TEXT    PRIMARY KEY NOT NULL,
    "user_id"     TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "title"       TEXT    NOT NULL,
    "message"     TEXT    NOT NULL,
    "type"        TEXT    NOT NULL DEFAULT 'general'
                          CHECK (type IN ('general','request_update','assignment_feedback','new_announcement','new_assignment')),
    "read"        INTEGER NOT NULL DEFAULT 0,
    "related_id"  TEXT,
    "created_at"  INTEGER NOT NULL
  );
`);
console.log("✓  notification");

// ─── Audit log ─────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "audit_log" (
    "id"               TEXT    PRIMARY KEY NOT NULL,
    "actor_id"         TEXT    NOT NULL REFERENCES "user"("id"),
    "action"           TEXT    NOT NULL,
    "target_user_id"   TEXT,
    "target_user_email" TEXT,
    "details"          TEXT,
    "created_at"       INTEGER NOT NULL
  );
`);
console.log("✓  audit_log");

// ─── Uploads ────────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "upload" (
    "id"             TEXT    PRIMARY KEY NOT NULL,
    "uploader_id"    TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "category"       TEXT    NOT NULL
                             CHECK (category IN ('avatar','lecture','material','assignment_prompt','assignment_submission')),
    "mime_type"      TEXT    NOT NULL,
    "size"           INTEGER NOT NULL,
    "original_name"  TEXT    NOT NULL,
    "url"            TEXT    NOT NULL UNIQUE,
    "attached_at"    INTEGER,
    "created_at"     INTEGER NOT NULL
  );
`);
console.log("✓  upload");

db.exec(`CREATE INDEX IF NOT EXISTS "idx_upload_uploader_id" ON "upload"(uploader_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS "idx_upload_attached_created" ON "upload"(attached_at, created_at);`);
console.log("✓  upload indexes");

db.close();

console.log(`
Database setup complete!
18 tables created (or already existed).

Running academic-scope migration (adds specialization columns, backfills
legacy academicYear/classSection values, drops the unused major column)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-academic-scope.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running auth-security migration (adds is_active column, enforces unique
studentId index)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-auth-security.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running request-routing migration (adds academic-scope snapshot columns to
request, backfills status history, enforces one active supervisor per
scope)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-request-routing.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running announcement-audience migration (collapses target_type to
all/scope/course, allows admin-authored announcements)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-announcement-audience.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running admin-audit migration (adds audit_log table and the
course_assistant uniqueness index for upgrades from older databases)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-admin-audit.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running schedule-integrity migration (deduplicates schedule_entry rows per
course and enforces the one-slot-per-course uniqueness index)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-schedule-integrity.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running performance-indexes migration (adds indexes for the WHERE/JOIN/
ORDER BY patterns used across the app, plus the assignment-submission
uniqueness index)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-performance-indexes.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Running upload-security migration (adds the upload tracking table and its
indexes for upgrades from older databases)...
`);

execFileSync(process.execPath, [join(__dirname, "migrate-upload-security.mjs")], {
  stdio: "inherit",
  env: process.env,
});

console.log(`
Next steps:
  npm run db:seed   — insert test accounts and sample data
  npm run dev       — start the development server
`);
