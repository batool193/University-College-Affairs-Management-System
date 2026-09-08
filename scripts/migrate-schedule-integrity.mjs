/**
 * One-time migration: fixes two pre-existing schedule_entry data-integrity
 * gaps found in the schedule-workflow audit:
 *
 *  1. The schedule generator historically never set `specialization` on
 *     generated rows (always NULL), even when the source course was
 *     specialization-specific. That made the row visible to every
 *     specialization via the student route's `isNull(specialization)`
 *     fallback — the opposite of intended scoping. Backfill it from the
 *     parent course.
 *  2. The generator always INSERTed, never replaced, so re-running
 *     "generate + save" for the same section produced duplicate rows per
 *     course. Keep only the newest row per course_id, then enforce a unique
 *     index so this can never silently recur.
 *
 * Safe to re-run — every step checks current state before acting.
 *   node scripts/migrate-schedule-integrity.mjs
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

console.log(`Migrating schedule integrity data in: ${dbPath}\n`);

// ─── 1. Backfill specialization from the parent course ─────────────────────

const drifted = db
  .prepare(
    `SELECT se.id, c.specialization AS course_specialization
     FROM schedule_entry se
     JOIN course c ON c.id = se.course_id
     WHERE (se.specialization IS NULL AND c.specialization IS NOT NULL)
        OR (se.specialization IS NOT NULL AND c.specialization IS NULL)
        OR (se.specialization IS NOT NULL AND c.specialization IS NOT NULL AND se.specialization != c.specialization)`
  )
  .all();

if (drifted.length > 0) {
  const update = db.prepare(`UPDATE schedule_entry SET specialization = ? WHERE id = ?`);
  for (const row of drifted) {
    update.run(row.course_specialization, row.id);
  }
  console.log(`  + backfilled specialization on ${drifted.length} schedule_entry row(s) from their course`);
} else {
  console.log(`  ✓  schedule_entry.specialization already matches parent course for all rows`);
}

// ─── 2. Deduplicate: keep only the newest row per course_id ────────────────

const duplicates = db
  .prepare(
    `SELECT course_id, COUNT(*) AS c FROM schedule_entry GROUP BY course_id HAVING c > 1`
  )
  .all();

if (duplicates.length > 0) {
  const deleteOlder = db.prepare(`
    DELETE FROM schedule_entry
    WHERE course_id = ?
      AND id NOT IN (
        SELECT id FROM schedule_entry WHERE course_id = ?
        ORDER BY created_at DESC, id DESC LIMIT 1
      )
  `);
  let removed = 0;
  for (const d of duplicates) {
    const before = db.prepare(`SELECT COUNT(*) AS c FROM schedule_entry WHERE course_id = ?`).get(d.course_id).c;
    deleteOlder.run(d.course_id, d.course_id);
    const after = db.prepare(`SELECT COUNT(*) AS c FROM schedule_entry WHERE course_id = ?`).get(d.course_id).c;
    removed += before - after;
  }
  console.log(`  + removed ${removed} duplicate schedule_entry row(s) across ${duplicates.length} course(s), keeping the newest per course`);
} else {
  console.log(`  ✓  no duplicate schedule_entry rows per course`);
}

// ─── 3. Enforce the unique index ────────────────────────────────────────────

db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "schedule_entry_course_unique" ON "schedule_entry"(course_id);`);
console.log(`  ✓  unique index on schedule_entry(course_id) ensured`);

db.close();

console.log(`\nMigration finished.`);
