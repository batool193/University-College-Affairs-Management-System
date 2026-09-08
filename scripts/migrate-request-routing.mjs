/**
 * One-time migration: adds academic-scope snapshot columns to `request`,
 * creates the `request_status_history` table (backfilling one row per
 * existing request from its current status), and enforces at most one
 * active supervisor per (academicYear, specialization) scope.
 *
 * Safe to re-run — every step checks current state before acting.
 *   node scripts/migrate-request-routing.mjs
 */

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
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

console.log(`Migrating request routing data in: ${dbPath}\n`);

function columnNames(table) {
  return db.prepare(`PRAGMA table_info("${table}")`).all().map((r) => r.name);
}

function tableExists(table) {
  const row = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name = ?`)
    .get(table);
  return !!row;
}

// ─── 1. Add snapshot columns to request ────────────────────────────────────

for (const col of ["academic_year", "class_section", "specialization"]) {
  if (!columnNames("request").includes(col)) {
    db.exec(`ALTER TABLE "request" ADD COLUMN "${col}" TEXT`);
    console.log(`  + added column request.${col}`);
  }
}

// Backfill from the submitting student's current profile (best-effort —
// this is historical data that predates snapshotting, so it can only ever
// approximate what the student's scope was at submission time).
const requestsMissingSnapshot = db
  .prepare(`SELECT id, student_id FROM "request" WHERE academic_year IS NULL`)
  .all();

let backfilled = 0;
const orphaned = [];

for (const r of requestsMissingSnapshot) {
  const student = db
    .prepare(`SELECT academic_year, class_section, specialization FROM "user" WHERE id = ?`)
    .get(r.student_id);
  if (!student) {
    orphaned.push(r.id);
    continue;
  }
  db.prepare(
    `UPDATE "request" SET academic_year = ?, class_section = ?, specialization = ? WHERE id = ?`
  ).run(student.academic_year, student.class_section, student.specialization, r.id);
  backfilled++;
}

if (backfilled > 0) console.log(`  ✓  backfilled academic-scope snapshot on ${backfilled} existing request(s)`);
if (orphaned.length > 0) {
  console.log(`\n⚠  ${orphaned.length} request(s) reference a student that no longer exists — left unsnapshotted:`);
  for (const id of orphaned) console.log(`    request.id = ${id}`);
}

// ─── 2. request_status_history table ───────────────────────────────────────

if (!tableExists("request_status_history")) {
  db.exec(`
    CREATE TABLE "request_status_history" (
      "id"           TEXT    PRIMARY KEY NOT NULL,
      "request_id"   TEXT    NOT NULL REFERENCES "request"("id") ON DELETE CASCADE,
      "status"       TEXT    NOT NULL
                             CHECK (status IN ('new','in_progress','approved','rejected')),
      "note"         TEXT,
      "changed_by"   TEXT    REFERENCES "user"("id"),
      "created_at"   INTEGER NOT NULL
    );
  `);
  console.log(`  + created table request_status_history`);

  const existingRequests = db
    .prepare(`SELECT id, status, response_message, supervisor_id, created_at, updated_at FROM "request"`)
    .all();

  const insertHistory = db.prepare(
    `INSERT INTO "request_status_history" (id, request_id, status, note, changed_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (const r of existingRequests) {
    // One synthetic "new" entry at creation, plus — if the request has since
    // moved on — a second entry reflecting its current status, so nothing
    // that already happened silently disappears from the timeline.
    insertHistory.run(randomUUID(), r.id, "new", null, null, r.created_at);
    if (r.status !== "new") {
      insertHistory.run(
        randomUUID(),
        r.id,
        r.status,
        r.response_message,
        r.supervisor_id,
        r.updated_at
      );
    }
  }
  console.log(`  ✓  backfilled status history for ${existingRequests.length} existing request(s)`);
} else {
  console.log(`  ✓  request_status_history already present`);
}

// ─── 3. Enforce one active supervisor per (year, specialization) scope ─────

const scopeDuplicates = db
  .prepare(
    `SELECT academic_year, COALESCE(specialization, '') AS spec, COUNT(*) AS c
     FROM "user"
     WHERE role = 'supervisor' AND is_active = 1
     GROUP BY academic_year, spec
     HAVING c > 1`
  )
  .all();

if (scopeDuplicates.length > 0) {
  console.log(`\n⚠  ${scopeDuplicates.length} supervisor scope(s) have more than one active supervisor — unique index NOT created:`);
  for (const d of scopeDuplicates) {
    console.log(`    year=${d.academic_year} specialization=${d.spec || "(none)"} (${d.c} supervisors)`);
  }
  console.log(`    Deactivate/reassign duplicates via the admin panel, then re-run this script.`);
} else {
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS "supervisor_scope_unique"
    ON "user"(academic_year, COALESCE(specialization, ''))
    WHERE role = 'supervisor' AND is_active = 1;
  `);
  console.log(`  ✓  supervisor_scope_unique index ensured`);
}

db.close();

console.log(`\nMigration finished.`);
