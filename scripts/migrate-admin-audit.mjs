/**
 * One-time migration: creates the audit_log table (if missing) and enforces
 * a unique index on course_assistant(course_id, assistant_id) so an
 * assistant can never be linked to the same course twice. Safe to re-run —
 * every step checks current state before acting.
 *
 * Run after pulling this change and before `npm run db:seed`:
 *   node scripts/migrate-admin-audit.mjs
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

console.log(`Migrating admin/audit data in: ${dbPath}\n`);

function tableExists(name) {
  const row = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`)
    .get(name);
  return !!row;
}

// ─── 1. Create audit_log if missing ────────────────────────────────────────

if (!tableExists("audit_log")) {
  db.exec(`
    CREATE TABLE "audit_log" (
      "id"                TEXT    PRIMARY KEY NOT NULL,
      "actor_id"          TEXT    NOT NULL REFERENCES "user"("id"),
      "action"            TEXT    NOT NULL,
      "target_user_id"    TEXT,
      "target_user_email" TEXT,
      "details"           TEXT,
      "created_at"        INTEGER NOT NULL
    );
  `);
  console.log(`  + created table audit_log`);
} else {
  console.log(`  ✓  audit_log already present`);
}

// ─── 2. Enforce course_assistant uniqueness at the DB level ───────────────

const duplicates = db
  .prepare(
    `SELECT course_id, assistant_id, COUNT(*) AS c FROM "course_assistant"
     GROUP BY course_id, assistant_id HAVING c > 1`
  )
  .all();

if (duplicates.length > 0) {
  console.log(`\n⚠  ${duplicates.length} duplicate course_assistant assignment(s) found — unique index NOT created:`);
  for (const d of duplicates) {
    console.log(`    course_id=${d.course_id} assistant_id=${d.assistant_id} (${d.c} rows)`);
  }
  console.log(`    Resolve these manually (remove duplicate rows), then re-run this script.`);
} else {
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS "course_assistant_unique"
    ON "course_assistant"(course_id, assistant_id);
  `);
  console.log(`  ✓  unique index on course_assistant(course_id, assistant_id) ensured`);
}

db.close();

console.log(`\nMigration finished.`);
