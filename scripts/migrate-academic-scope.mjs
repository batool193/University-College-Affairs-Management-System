/**
 * One-time migration: converts existing academic-scope data (academicYear,
 * classSection) to the canonical values in lib/academic.ts, adds the new
 * `specialization` / `target_specialization` columns, and drops the dead
 * `major` column.
 *
 * Safe to re-run — every step checks current state before acting.
 * Run after pulling this change and before `npm run db:seed`:
 *   node scripts/migrate-academic-scope.mjs
 */

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACADEMIC_YEARS,
  CLASS_SECTIONS,
  normalizeAcademicYear,
} from "../lib/academic.ts";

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

console.log(`Migrating academic scope data in: ${dbPath}\n`);

function columnNames(table) {
  return db.prepare(`PRAGMA table_info("${table}")`).all().map((r) => r.name);
}

function addColumnIfMissing(table, column, ddl) {
  if (!columnNames(table).includes(column)) {
    db.exec(`ALTER TABLE "${table}" ADD COLUMN ${ddl}`);
    console.log(`  + added column ${table}.${column}`);
  }
}

// ─── 1. Add new columns ─────────────────────────────────────────────────────

addColumnIfMissing("user", "specialization", `"specialization" TEXT`);
addColumnIfMissing("course", "specialization", `"specialization" TEXT`);
addColumnIfMissing("schedule_entry", "specialization", `"specialization" TEXT`);
addColumnIfMissing(
  "announcement",
  "target_specialization",
  `"target_specialization" TEXT`
);

// ─── 2. Drop the dead `major` column, if present ───────────────────────────

if (columnNames("user").includes("major")) {
  const nonEmpty = db
    .prepare(`SELECT count(*) AS c FROM "user" WHERE major IS NOT NULL AND major != ''`)
    .get().c;
  if (nonEmpty > 0) {
    console.log(
      `  ! skipped dropping user.major — ${nonEmpty} row(s) have a non-empty value; investigate before dropping manually`
    );
  } else {
    db.exec(`ALTER TABLE "user" DROP COLUMN "major"`);
    console.log(`  - dropped unused column user.major`);
  }
}

// ─── 3. Backfill academicYear: Arabic labels -> canonical numeric strings ──

const YEAR_TABLES = [
  { table: "user", column: "academic_year" },
  { table: "course", column: "academic_year" },
  { table: "schedule_entry", column: "academic_year" },
  { table: "announcement", column: "target_year" },
];

let unresolvedYears = [];

for (const { table, column } of YEAR_TABLES) {
  const rows = db
    .prepare(`SELECT rowid AS rid, "${column}" AS val FROM "${table}" WHERE "${column}" IS NOT NULL`)
    .all();

  for (const row of rows) {
    const normalized = normalizeAcademicYear(row.val);
    if (normalized === null) {
      unresolvedYears.push({ table, column, rowid: row.rid, value: row.val });
      continue;
    }
    if (normalized !== row.val) {
      db.prepare(`UPDATE "${table}" SET "${column}" = ? WHERE rowid = ?`).run(
        normalized,
        row.rid
      );
    }
  }
}

console.log(
  `\n  ✓  academicYear backfill complete (${YEAR_TABLES.map((t) => t.table).join(", ")})`
);

// ─── 4. classSection: letters already canonical, log anything else ────────

const SECTION_TABLES = [
  { table: "user", column: "class_section" },
  { table: "course", column: "class_section" },
  { table: "schedule_entry", column: "class_section" },
  { table: "announcement", column: "target_section" },
];

let unresolvedSections = [];

for (const { table, column } of SECTION_TABLES) {
  const rows = db
    .prepare(`SELECT rowid AS rid, "${column}" AS val FROM "${table}" WHERE "${column}" IS NOT NULL`)
    .all();

  for (const row of rows) {
    const val = String(row.val).trim();
    if ((CLASS_SECTIONS).includes(val)) continue; // already canonical
    // Numeric or unrecognized section values cannot be safely mapped to a
    // letter (e.g. "1" could mean section A, or just be legacy junk data) —
    // report instead of guessing, per data-safety requirement.
    unresolvedSections.push({ table, column, rowid: row.rid, value: row.val });
  }
}

// ─── 5. Report ──────────────────────────────────────────────────────────────

if (unresolvedYears.length > 0) {
  console.log(`\n⚠  ${unresolvedYears.length} academicYear value(s) could not be safely migrated:`);
  for (const u of unresolvedYears) {
    console.log(`    ${u.table}.${u.column} (rowid ${u.rowid}) = ${JSON.stringify(u.value)}`);
  }
  console.log(
    `    Valid canonical values: ${ACADEMIC_YEARS.join(", ")}. Fix these manually.`
  );
} else {
  console.log(`\n✓  No unresolved academicYear values.`);
}

if (unresolvedSections.length > 0) {
  console.log(`\n⚠  ${unresolvedSections.length} classSection value(s) need manual review (not auto-mapped):`);
  for (const u of unresolvedSections) {
    console.log(`    ${u.table}.${u.column} (rowid ${u.rowid}) = ${JSON.stringify(u.value)}`);
  }
  console.log(`    Valid canonical values: ${CLASS_SECTIONS.join(", ")}. Set these manually once the correct section is known.`);
} else {
  console.log(`✓  No unresolved classSection values.`);
}

db.close();

console.log(`\nMigration finished.`);
