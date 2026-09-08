/**
 * One-time migration: collapses the announcement `target_type` enum from
 * six mutually-exclusive values (all/year/section/course/semester/
 * specialization) down to three (all/scope/course), where "scope" now
 * supports combining year+section+semester+specialization simultaneously
 * instead of picking exactly one. Also widens `author_role` to allow
 * "admin". SQLite can't ALTER a CHECK constraint in place, so this rebuilds
 * the table (standard, safe SQLite pattern) and copies every row across —
 * no data is dropped, values are remapped 1:1.
 *
 * Safe to re-run — checks the current CHECK constraint text before acting.
 *   node scripts/migrate-announcement-audience.mjs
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

console.log(`Migrating announcement audience model in: ${dbPath}\n`);

const currentSql = db
  .prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='announcement'`)
  .get();

const alreadyMigrated =
  currentSql && /target_type.*CHECK\s*\(target_type IN \('all','scope','course'\)\)/s.test(currentSql.sql);

if (alreadyMigrated) {
  console.log("  ✓  announcement table already uses the all/scope/course model");
} else if (!currentSql) {
  console.log("  ✓  no announcement table found — nothing to migrate (fresh install)");
} else {
  const legacyToScope = new Set(["year", "section", "semester", "specialization"]);

  db.exec("BEGIN");
  try {
    db.exec(`
      CREATE TABLE "announcement_new" (
        "id"                    TEXT    PRIMARY KEY NOT NULL,
        "title"                 TEXT    NOT NULL,
        "content"               TEXT    NOT NULL,
        "author_id"             TEXT    NOT NULL REFERENCES "user"("id"),
        "author_role"           TEXT    NOT NULL
                                        CHECK (author_role IN ('teacher','supervisor','assistant','admin')),
        "target_type"           TEXT    NOT NULL DEFAULT 'all'
                                        CHECK (target_type IN ('all','scope','course')),
        "target_year"           TEXT    CHECK (target_year IN ('1','2','3','4','5')),
        "target_section"        TEXT    CHECK (target_section IN ('A','B','C')),
        "target_course_id"      TEXT    REFERENCES "course"("id"),
        "target_semester"       TEXT    CHECK (target_semester IN ('1','2')),
        "target_specialization" TEXT    CHECK (target_specialization IN ('software','networks')),
        "created_at"            INTEGER NOT NULL,
        "updated_at"            INTEGER NOT NULL
      );
    `);

    const rows = db.prepare(`SELECT * FROM "announcement"`).all();
    const insert = db.prepare(`
      INSERT INTO "announcement_new"
        (id, title, content, author_id, author_role, target_type,
         target_year, target_section, target_course_id, target_semester, target_specialization,
         created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let remapped = 0;
    for (const r of rows) {
      const newType = legacyToScope.has(r.target_type) ? "scope" : r.target_type;
      if (newType !== r.target_type) remapped++;
      insert.run(
        r.id, r.title, r.content, r.author_id, r.author_role, newType,
        r.target_year, r.target_section, r.target_course_id, r.target_semester, r.target_specialization,
        r.created_at, r.updated_at
      );
    }

    db.exec(`DROP TABLE "announcement"`);
    db.exec(`ALTER TABLE "announcement_new" RENAME TO "announcement"`);
    db.exec("COMMIT");

    console.log(`  ✓  rebuilt announcement table (${rows.length} row(s) copied, ${remapped} legacy target_type value(s) remapped to 'scope')`);
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

db.close();

console.log(`\nMigration finished.`);
