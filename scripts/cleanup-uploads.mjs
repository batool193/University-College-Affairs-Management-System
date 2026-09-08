/**
 * Deletes upload rows (and their files under public/uploads/) that were
 * never attached to a real record and are older than the cutoff — e.g. a
 * user picked a file, it uploaded successfully, but they closed the form
 * without submitting. Safe to run repeatedly (e.g. from a daily cron job);
 * never touches a row with `attachedAt` set.
 *
 *   npm run uploads:cleanup                 (default: older than 24h)
 *   npm run uploads:cleanup -- --hours=1    (custom cutoff)
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

try {
  const envContent = readFileSync(join(rootDir, ".env.local"), "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [key, ...rest] = trimmed.split("=");
    if (key && !process.env[key]) process.env[key] = rest.join("=");
  }
} catch {}

const hoursArg = process.argv.find((a) => a.startsWith("--hours="));
const hours = hoursArg ? Number(hoursArg.split("=")[1]) : 24;
const olderThanMs = hours * 60 * 60 * 1000;

const { cleanupAbandonedUploads } = await import("@/lib/uploads-service");

const removed = await cleanupAbandonedUploads(olderThanMs);
console.log(`Removed ${removed} abandoned upload(s) older than ${hours}h.`);
