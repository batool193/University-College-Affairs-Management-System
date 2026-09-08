import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = mkdtempSync(join(tmpdir(), "uploads-test-"));
const dbPath = join(tmpDir, "test.db");

process.env.DATABASE_URL = dbPath;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.EMAIL_PROVIDER = "console";

execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], {
  env: { ...process.env },
});

const { db } = await import("@/lib/db");
const { user, upload: uploadTable, course } = await import("@/lib/db/schema");
const { eq } = await import("drizzle-orm");
const { sniffAllowedType, isUploadCategory, UPLOAD_CATEGORY_RULES } = await import("@/lib/uploads");
const { recordUpload, claimUpload, cleanupAbandonedUploads } = await import("@/lib/uploads-service");
const { resolveStudentIdsForCourse } = await import("@/lib/audience");

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}-${seq}-${randomUUID().slice(0, 8)}`;
}

async function insertUser(overrides: Partial<{
  role: "student" | "teacher" | "assistant" | "supervisor" | "admin";
  academicYear: string | null;
  classSection: string | null;
  specialization: string | null;
}>) {
  const id = uid("u");
  const now = new Date();
  await db.insert(user).values({
    id,
    name: `Test ${id}`,
    email: `${id}@example.com`,
    emailVerified: true,
    role: overrides.role ?? "student",
    isActive: true,
    academicYear: overrides.academicYear ?? null,
    classSection: overrides.classSection ?? null,
    specialization: overrides.specialization ?? null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

describe("upload category rules never let every role upload every type", () => {
  test("students cannot use the 'lecture' category, teachers can", () => {
    assert.equal(UPLOAD_CATEGORY_RULES.lecture.allowedRoles.includes("student"), false);
    assert.equal(UPLOAD_CATEGORY_RULES.lecture.allowedRoles.includes("teacher"), true);
  });

  test("only students may use 'assignment_submission'", () => {
    assert.deepEqual(UPLOAD_CATEGORY_RULES.assignment_submission.allowedRoles, ["student"]);
  });

  test("avatar category is image-only with a 2MB cap", () => {
    assert.deepEqual(UPLOAD_CATEGORY_RULES.avatar.allowedMimeTypes, ["image/png", "image/jpeg"]);
    assert.equal(UPLOAD_CATEGORY_RULES.avatar.maxBytes, 2 * 1024 * 1024);
  });

  test("isUploadCategory rejects unknown/empty values", () => {
    assert.equal(isUploadCategory("lecture"), true);
    assert.equal(isUploadCategory("anything-else"), false);
    assert.equal(isUploadCategory(""), false);
    assert.equal(isUploadCategory(null), false);
  });
});

describe("server-side content sniffing (never trust the declared MIME type alone)", () => {
  test("a real PNG is accepted for the avatar category", () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0]);
    const result = sniffAllowedType(pngBytes, "image/png", UPLOAD_CATEGORY_RULES.avatar.allowedMimeTypes);
    assert.equal(result?.mimeType, "image/png");
    assert.equal(result?.extension, "png");
  });

  test("bytes that don't match any signature are rejected even with a spoofed declared type", () => {
    const fakeBytes = Buffer.from("<script>alert(1)</script>this is not an image at all, just html-ish text with a null byte next \0");
    const result = sniffAllowedType(fakeBytes, "image/png", UPLOAD_CATEGORY_RULES.avatar.allowedMimeTypes);
    assert.equal(result, null);
  });

  test("an executable's real bytes are rejected regardless of an empty/spoofed declared type", () => {
    // MZ header — a Windows PE executable — must never sneak through as any allowed type.
    const exeBytes = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const result = sniffAllowedType(exeBytes, "", UPLOAD_CATEGORY_RULES.lecture.allowedMimeTypes);
    assert.equal(result, null);
  });

  test("a PDF is accepted for lecture/material categories", () => {
    const pdfBytes = Buffer.from("%PDF-1.4\n%some pdf content here");
    const result = sniffAllowedType(pdfBytes, "application/pdf", UPLOAD_CATEGORY_RULES.lecture.allowedMimeTypes);
    assert.equal(result?.mimeType, "application/pdf");
    assert.equal(result?.extension, "pdf");
  });

  test("a zip-container file is only accepted as the declared candidate, not blindly as docx", () => {
    const zipBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
    const asZip = sniffAllowedType(zipBytes, "application/zip", UPLOAD_CATEGORY_RULES.material.allowedMimeTypes);
    assert.equal(asZip?.mimeType, "application/zip");

    const asDocx = sniffAllowedType(zipBytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", UPLOAD_CATEGORY_RULES.material.allowedMimeTypes);
    assert.equal(asDocx?.mimeType, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

    // A category that doesn't allow either zip container type must reject it outright.
    const rejected = sniffAllowedType(zipBytes, "application/zip", UPLOAD_CATEGORY_RULES.avatar.allowedMimeTypes);
    assert.equal(rejected, null);
  });
});

describe("claimUpload: prevent attaching another user's uploaded file", () => {
  test("the uploader can claim their own file for the correct category", async () => {
    const uploaderId = await insertUser({ role: "student" });
    const url = `/uploads/${randomUUID()}.pdf`;
    await recordUpload({ uploaderId, category: "assignment_submission", mimeType: "application/pdf", size: 1024, originalName: "hw.pdf", url });

    const claimed = await claimUpload(uploaderId, url, "assignment_submission");
    assert.equal(claimed, true);

    const [row] = await db.select().from(uploadTable).where(eq(uploadTable.url, url));
    assert.ok(row.attachedAt, "attachedAt should be set once claimed");
  });

  test("a different user cannot claim someone else's uploaded file by reusing its URL", async () => {
    const uploaderId = await insertUser({ role: "student" });
    const attackerId = await insertUser({ role: "student" });
    const url = `/uploads/${randomUUID()}.pdf`;
    await recordUpload({ uploaderId, category: "assignment_submission", mimeType: "application/pdf", size: 1024, originalName: "hw.pdf", url });

    const claimed = await claimUpload(attackerId, url, "assignment_submission");
    assert.equal(claimed, false);
  });

  test("a file uploaded for one category cannot be attached as another (e.g. a lecture file used as an avatar)", async () => {
    const uploaderId = await insertUser({ role: "teacher" });
    const url = `/uploads/${randomUUID()}.pdf`;
    await recordUpload({ uploaderId, category: "lecture", mimeType: "application/pdf", size: 1024, originalName: "slides.pdf", url });

    const claimed = await claimUpload(uploaderId, url, "avatar");
    assert.equal(claimed, false);
  });

  test("a URL with no matching upload row at all is never accepted", async () => {
    const uploaderId = await insertUser({ role: "student" });
    const claimed = await claimUpload(uploaderId, "/uploads/does-not-exist.pdf", "assignment_submission");
    assert.equal(claimed, false);
  });
});

describe("abandoned upload cleanup", () => {
  test("an old, never-attached upload is removed; a recently-attached one is left alone", async () => {
    const uploaderId = await insertUser({ role: "student" });

    const oldUnattachedUrl = `/uploads/${randomUUID()}.pdf`;
    const oldUnattachedFilename = oldUnattachedUrl.split("/").pop()!;
    const uploadDir = join(rootDir, "public", "uploads");
    mkdirSync(uploadDir, { recursive: true });
    writeFileSync(join(uploadDir, oldUnattachedFilename), "test");

    await db.insert(uploadTable).values({
      id: uid("upl"),
      uploaderId,
      category: "assignment_submission",
      mimeType: "application/pdf",
      size: 4,
      originalName: "old.pdf",
      url: oldUnattachedUrl,
      attachedAt: null,
      createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000), // 48h ago
    });

    const attachedUrl = `/uploads/${randomUUID()}.pdf`;
    await recordUpload({ uploaderId, category: "assignment_submission", mimeType: "application/pdf", size: 4, originalName: "kept.pdf", url: attachedUrl });
    await claimUpload(uploaderId, attachedUrl, "assignment_submission");

    const removed = await cleanupAbandonedUploads(24 * 60 * 60 * 1000);
    assert.ok(removed >= 1);

    const [oldRow] = await db.select().from(uploadTable).where(eq(uploadTable.url, oldUnattachedUrl));
    assert.equal(oldRow, undefined, "the old unattached row should be gone");

    const [keptRow] = await db.select().from(uploadTable).where(eq(uploadTable.url, attachedUrl));
    assert.ok(keptRow, "the attached row must survive cleanup");
  });
});

describe("assignment/grading notification audience resolution", () => {
  test("resolveStudentIdsForCourse only returns students matching that course's exact scope", async () => {
    const teacherId = await insertUser({ role: "teacher" });
    const matchingStudent = await insertUser({ role: "student", academicYear: "2", classSection: "A", specialization: null });
    const otherYearStudent = await insertUser({ role: "student", academicYear: "3", classSection: "A", specialization: "software" });

    const now = new Date();
    const courseId = uid("course");
    await db.insert(course).values({
      id: courseId, name: "Test course", code: null,
      academicYear: "2", semester: "1", classSection: "A", specialization: null,
      teacherId, status: "active", createdAt: now, updatedAt: now,
    });

    const ids = await resolveStudentIdsForCourse(courseId);
    assert.ok(ids.includes(matchingStudent));
    assert.ok(!ids.includes(otherYearStudent));
  });
});

process.on("exit", () => {
  try {
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
});
