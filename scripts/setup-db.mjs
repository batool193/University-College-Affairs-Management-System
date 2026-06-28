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
    "student_id"     TEXT,
    "academic_year"  TEXT,
    "major"          TEXT,
    "class_section"  TEXT,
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
    "academic_year"  TEXT    NOT NULL,
    "semester"       TEXT    NOT NULL,
    "class_section"  TEXT,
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
                               CHECK (author_role IN ('teacher','supervisor','assistant')),
    "target_type"      TEXT    NOT NULL DEFAULT 'all'
                               CHECK (target_type IN ('all','year','section','course','semester')),
    "target_year"      TEXT,
    "target_section"   TEXT,
    "target_course_id" TEXT    REFERENCES "course"("id"),
    "target_semester"  TEXT,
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
    "created_at"       INTEGER NOT NULL,
    "updated_at"       INTEGER NOT NULL
  );
`);
console.log("✓  request");

// ─── Schedule ──────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS "schedule_entry" (
    "id"             TEXT    PRIMARY KEY NOT NULL,
    "academic_year"  TEXT    NOT NULL,
    "semester"       TEXT    NOT NULL,
    "class_section"  TEXT    NOT NULL,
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

db.close();

console.log(`
Database setup complete!
16 tables created (or already existed).

Next steps:
  npm run db:seed   — insert test accounts and sample data
  npm run dev       — start the development server
`);
