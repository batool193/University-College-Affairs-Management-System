/**
 * One-time migration: creates the `upload` table (ownership/category
 * tracking for every file accepted by POST /api/upload) and its indexes for
 * databases created before this table existed. Existing files already
 * written under public/uploads/ before this migration have no matching
 * `upload` row — any route that now requires claimUpload() to succeed will
 * correctly reject a URL for such a legacy file, since there is no way to
 * retroactively know who uploaded it or for what purpose. That is treated
 * as acceptable here (pre-existing seed/demo data only); a real production
 * upgrade with real user-uploaded files would need a one-off backfill
 * script written against that deployment's actual data.
 *
 *   node scripts/migrate-upload-security.mjs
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

console.log(`Migrating upload-security data in: ${dbPath}\n`);

function tableExists(name) {
  return !!db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`).get(name);
}

if (!tableExists("upload")) {
  db.exec(`
    CREATE TABLE "upload" (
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
  console.log(`  + created table upload`);
} else {
  console.log(`  ✓  upload already present`);
}

db.exec(`CREATE INDEX IF NOT EXISTS "idx_upload_uploader_id" ON "upload"(uploader_id);`);
db.exec(`CREATE INDEX IF NOT EXISTS "idx_upload_attached_created" ON "upload"(attached_at, created_at);`);
console.log(`  ✓  upload indexes ensured`);

db.close();

console.log(`\nMigration finished.`);
