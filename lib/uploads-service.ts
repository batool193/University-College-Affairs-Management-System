import { randomUUID } from "node:crypto";
import { eq, and, isNull, lt } from "drizzle-orm";
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { db } from "@/lib/db";
import { upload as uploadTable } from "@/lib/db/schema";
import type { UploadCategory } from "@/lib/uploads";

export async function recordUpload(input: {
  uploaderId: string;
  category: UploadCategory;
  mimeType: string;
  size: number;
  originalName: string;
  url: string;
}) {
  const now = new Date();
  await db.insert(uploadTable).values({
    id: randomUUID(),
    uploaderId: input.uploaderId,
    category: input.category,
    mimeType: input.mimeType,
    size: input.size,
    originalName: input.originalName,
    url: input.url,
    attachedAt: null,
    createdAt: now,
  });
}

/**
 * The single check every route must run before persisting a client-supplied
 * upload URL onto a real record. Confirms the URL corresponds to a file
 * *this* user actually uploaded, *for this specific purpose* — closes the
 * "copy someone else's URL into my own request" and "submit a lecture file
 * as my assignment submission" gaps. Marks the row attached on success so
 * the abandoned-upload cleanup script leaves it alone.
 */
export async function claimUpload(
  uploaderId: string,
  url: string,
  expectedCategory: UploadCategory
): Promise<boolean> {
  const [row] = await db.select().from(uploadTable).where(eq(uploadTable.url, url));
  if (!row) return false;
  if (row.uploaderId !== uploaderId) return false;
  if (row.category !== expectedCategory) return false;

  if (!row.attachedAt) {
    await db.update(uploadTable).set({ attachedAt: new Date() }).where(eq(uploadTable.id, row.id));
  }
  return true;
}

/**
 * Deletes any upload rows (and their files) older than `olderThanMs` that
 * were never attached to a real record — abandoned uploads from a form the
 * user never submitted. Safe to run repeatedly (e.g. from a cron/admin
 * action); never touches a row with `attachedAt` set.
 */
export function cleanupAbandonedUploads(olderThanMs = 24 * 60 * 60 * 1000) {
  return cleanupAbandonedUploadsAsync(olderThanMs);
}

async function cleanupAbandonedUploadsAsync(olderThanMs: number) {
  const cutoff = new Date(Date.now() - olderThanMs);
  const rows = await db
    .select()
    .from(uploadTable)
    .where(and(isNull(uploadTable.attachedAt), lt(uploadTable.createdAt, cutoff)));

  let removed = 0;
  for (const row of rows) {
    const filename = row.url.split("/").pop();
    if (filename) {
      const filePath = join(process.cwd(), "public", "uploads", filename);
      if (existsSync(filePath)) {
        try {
          unlinkSync(filePath);
        } catch {
          continue; // leave the DB row if the file couldn't be removed, so a retry can pick it up
        }
      }
    }
    await db.delete(uploadTable).where(eq(uploadTable.id, row.id));
    removed++;
  }
  return removed;
}

/** Deletes the previous avatar file when a user replaces it — best-effort, never blocks the request. */
export function deleteUploadedFile(url: string | null | undefined) {
  if (!url || !url.startsWith("/uploads/")) return;
  const filename = url.split("/").pop();
  if (!filename) return;
  const filePath = join(process.cwd(), "public", "uploads", filename);
  try {
    if (existsSync(filePath)) unlinkSync(filePath);
  } catch {
    // best-effort cleanup only
  }
}
