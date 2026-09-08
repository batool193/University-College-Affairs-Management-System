/**
 * One-time migration: adds the `is_active` column (defaults every existing
 * row to active) and enforces a unique index on `student_id` at the DB
 * level. Safe to re-run — every step checks current state before acting.
 *
 * Run after pulling this change and before `npm run db:seed`:
 *   node scripts/migrate-auth-security.mjs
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

console.log(`Migrating auth/security data in: ${dbPath}\n`);

function columnNames(table) {
  return db.prepare(`PRAGMA table_info("${table}")`).all().map((r) => r.name);
}

// ─── 1. Add is_active, defaulting existing rows to active ─────────────────

if (!columnNames("user").includes("is_active")) {
  db.exec(`ALTER TABLE "user" ADD COLUMN "is_active" INTEGER NOT NULL DEFAULT 1`);
  console.log(`  + added column user.is_active (all existing rows default to active)`);
} else {
  console.log(`  ✓  user.is_active already present`);
}

// ─── 2. Enforce studentId uniqueness at the DB level ───────────────────────

const duplicates = db
  .prepare(
    `SELECT student_id, COUNT(*) AS c FROM "user"
     WHERE student_id IS NOT NULL AND student_id != ''
     GROUP BY student_id HAVING c > 1`
  )
  .all();

if (duplicates.length > 0) {
  console.log(`\n⚠  ${duplicates.length} duplicate studentId value(s) found — unique index NOT created:`);
  for (const d of duplicates) {
    console.log(`    student_id = ${JSON.stringify(d.student_id)} (${d.c} rows)`);
  }
  console.log(`    Resolve these manually (reassign or clear duplicates), then re-run this script.`);
} else {
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "user_student_id_unique" ON "user"("student_id")`);
  console.log(`  ✓  unique index on user.student_id ensured`);
}

db.close();

console.log(`\nMigration finished.`);
