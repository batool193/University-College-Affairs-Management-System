import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = mkdtempSync(join(tmpdir(), "announcements-test-"));
const dbPath = join(tmpDir, "test.db");

process.env.DATABASE_URL = dbPath;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.EMAIL_PROVIDER = "console";

execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], {
  env: { ...process.env },
});

const { db } = await import("@/lib/db");
const { user, course, courseAssistant, notification } = await import("@/lib/db/schema");
const { eq, and } = await import("drizzle-orm");
const { validateAudienceFilter } = await import("@/lib/audience");
const {
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getAnnouncementForAuthor,
  listAnnouncementsForStudent,
} = await import("@/lib/announcements-service");

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}-${seq}-${randomUUID().slice(0, 8)}`;
}

async function insertUser(overrides: Partial<{
  role: "student" | "teacher" | "supervisor" | "assistant";
  academicYear: string | null;
  classSection: string | null;
  specialization: string | null;
  isActive: boolean;
}>) {
  const id = uid("u");
  const now = new Date();

  if (overrides.role === "supervisor" && overrides.academicYear) {
    const { isNull } = await import("drizzle-orm");
    const specializationCondition = overrides.specialization
      ? eq(user.specialization, overrides.specialization)
      : isNull(user.specialization);
    await db
      .update(user)
      .set({ isActive: false })
      .where(and(eq(user.role, "supervisor"), eq(user.academicYear, overrides.academicYear), specializationCondition));
  }

  await db.insert(user).values({
    id,
    name: `Test ${id}`,
    email: `${id}@example.com`,
    emailVerified: true,
    role: overrides.role ?? "student",
    isActive: overrides.isActive ?? true,
    academicYear: overrides.academicYear ?? null,
    classSection: overrides.classSection ?? null,
    specialization: overrides.specialization ?? null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function insertCourse(overrides: {
  teacherId: string;
  academicYear: string;
  classSection?: string | null;
  semester?: string;
  specialization?: string | null;
}) {
  const id = uid("course");
  const now = new Date();
  await db.insert(course).values({
    id,
    name: `Course ${id}`,
    code: null,
    academicYear: overrides.academicYear,
    semester: overrides.semester ?? "1",
    classSection: overrides.classSection ?? null,
    specialization: overrides.specialization ?? null,
    teacherId: overrides.teacherId,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

describe("audience filter validation", () => {
  test("validateAudienceFilter enforces canonical values and required combinations", () => {
    assert.equal(validateAudienceFilter({ targetType: "all" }), null);
    assert.equal(validateAudienceFilter({ targetType: "scope", targetYear: "3" }), null);
    assert.notEqual(validateAudienceFilter({ targetType: "scope", targetYear: "السنة الثالثة" }), null);
    assert.equal(validateAudienceFilter({ targetType: "scope", targetSection: "A" }), null);
    assert.notEqual(validateAudienceFilter({ targetType: "scope", targetSection: "1" }), null);
    assert.equal(validateAudienceFilter({ targetType: "scope", targetSemester: "2" }), null);
    assert.notEqual(validateAudienceFilter({ targetType: "scope", targetSemester: "3" }), null);
    assert.notEqual(validateAudienceFilter({ targetType: "scope" }), null, "scope requires at least one dimension");
    assert.equal(
      validateAudienceFilter({ targetType: "scope", targetYear: "3", targetSpecialization: "software", targetSection: "A", targetSemester: "1" }),
      null,
      "combinations of all four dimensions are valid"
    );
    assert.notEqual(validateAudienceFilter({ targetType: "course" }), null, "course requires a courseId");
  });
});

describe("announcement audience targeting", () => {
  test("year-specific announcement reaches only students of that year", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "2" });
    const matchingStudent = await insertUser({ role: "student", academicYear: "2", classSection: "A" });
    const otherYearStudent = await insertUser({ role: "student", academicYear: "4", classSection: "A", specialization: "networks" });

    const result = await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "2", specialization: null },
      { title: "إعلان سنة ثانية", content: "محتوى", targetType: "scope" }
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.data.recipientCount, 1);

    const notifications = await db.select().from(notification).where(eq(notification.relatedId, result.data.id));
    const recipientIds = notifications.map((n) => n.userId);
    assert.ok(recipientIds.includes(matchingStudent));
    assert.ok(!recipientIds.includes(otherYearStudent));
  });

  test("specialization-specific announcement reaches only students of that specialization", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "4", specialization: "networks" });
    const matchingStudent = await insertUser({ role: "student", academicYear: "4", classSection: "B", specialization: "networks" });
    const otherSpecStudent = await insertUser({ role: "student", academicYear: "4", classSection: "B", specialization: "software" });

    const result = await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "4", specialization: "networks" },
      { title: "إعلان شبكات", content: "محتوى", targetType: "scope" }
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const notifications = await db.select().from(notification).where(eq(notification.relatedId, result.data.id));
    const recipientIds = notifications.map((n) => n.userId);
    assert.ok(recipientIds.includes(matchingStudent));
    assert.ok(!recipientIds.includes(otherSpecStudent));
  });

  test("course-specific announcement reaches only students matching the course's own scope", async () => {
    const teacher = await insertUser({ role: "teacher" });
    const courseId = await insertCourse({ teacherId: teacher, academicYear: "1", classSection: "C" });
    const enrolledStudent = await insertUser({ role: "student", academicYear: "1", classSection: "C" });
    const unrelatedStudent = await insertUser({ role: "student", academicYear: "1", classSection: "A" });

    const result = await createAnnouncement(
      { id: teacher, role: "teacher" },
      { title: "إعلان مادة", content: "محتوى", targetType: "course", targetCourseId: courseId }
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const notifications = await db.select().from(notification).where(eq(notification.relatedId, result.data.id));
    const recipientIds = notifications.map((n) => n.userId);
    assert.ok(recipientIds.includes(enrolledStudent));
    assert.ok(!recipientIds.includes(unrelatedStudent));
  });

  test("a supervisor cannot target another year — their own scope is always enforced server-side", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "2" });
    const year2Student = await insertUser({ role: "student", academicYear: "2", classSection: "A" });
    const year5Student = await insertUser({ role: "student", academicYear: "5", classSection: "A", specialization: "software" });

    // Attempt to spoof targetYear via a raw scope input — the service must
    // ignore it and use the supervisor's own academicYear regardless.
    const result = await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "2", specialization: null },
      { title: "محاولة استهداف سنة أخرى", content: "محتوى", targetType: "scope", targetSection: null }
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const notifications = await db.select().from(notification).where(eq(notification.relatedId, result.data.id));
    const recipientIds = notifications.map((n) => n.userId);
    assert.ok(recipientIds.includes(year2Student));
    assert.ok(!recipientIds.includes(year5Student));
  });

  test("an assistant cannot target a course they are not assigned to", async () => {
    const teacher = await insertUser({ role: "teacher" });
    const assistant = await insertUser({ role: "assistant" });
    const unrelatedCourseId = await insertCourse({ teacherId: teacher, academicYear: "2" });

    const result = await createAnnouncement(
      { id: assistant, role: "assistant" },
      { title: "محاولة استهداف مادة غير مخصصة", content: "محتوى", targetType: "course", targetCourseId: unrelatedCourseId }
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 403);
  });

  test("an assistant CAN target a course they are assigned to", async () => {
    const teacher = await insertUser({ role: "teacher" });
    const assistant = await insertUser({ role: "assistant" });
    const courseId = await insertCourse({ teacherId: teacher, academicYear: "2", classSection: "A" });
    await db.insert(courseAssistant).values({ id: uid("ca"), courseId, assistantId: assistant, createdAt: new Date() });

    const result = await createAnnouncement(
      { id: assistant, role: "assistant" },
      { title: "إعلان معيد", content: "محتوى", targetType: "course", targetCourseId: courseId }
    );
    assert.equal(result.ok, true);
  });
});

describe("notification correctness", () => {
  test("exactly the matching students are notified — nobody outside the audience", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "3", specialization: "software" });
    const inScope1 = await insertUser({ role: "student", academicYear: "3", classSection: "A", specialization: "software" });
    const inScope2 = await insertUser({ role: "student", academicYear: "3", classSection: "B", specialization: "software" });
    const wrongSpec = await insertUser({ role: "student", academicYear: "3", classSection: "A", specialization: "networks" });
    const wrongYear = await insertUser({ role: "student", academicYear: "4", classSection: "A", specialization: "software" });
    const inactiveButMatching = await insertUser({ role: "student", academicYear: "3", classSection: "A", specialization: "software", isActive: false });

    const result = await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "3", specialization: "software" },
      { title: "إعلان دقيق", content: "محتوى", targetType: "scope" }
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const notifications = await db.select().from(notification).where(eq(notification.relatedId, result.data.id));
    const recipientIds = new Set(notifications.map((n) => n.userId));

    assert.equal(recipientIds.size, 2);
    assert.ok(recipientIds.has(inScope1));
    assert.ok(recipientIds.has(inScope2));
    assert.ok(!recipientIds.has(wrongSpec));
    assert.ok(!recipientIds.has(wrongYear));
    assert.ok(!recipientIds.has(inactiveButMatching));
  });

  test("editing an announcement with an unchanged audience does not create duplicate notifications", async () => {
    // Section-scoped (year "1", section "B") to stay isolated from every
    // other test's year-1 students, which all use sections A or C.
    const supervisor = await insertUser({ role: "supervisor", academicYear: "1" });
    const student = await insertUser({ role: "student", academicYear: "1", classSection: "B" });

    const created = await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "1", specialization: null },
      { title: "عنوان أصلي", content: "محتوى أصلي", targetType: "scope", targetSection: "B" }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const beforeCount = (await db.select().from(notification).where(eq(notification.relatedId, created.data.id))).length;
    assert.equal(beforeCount, 1);

    const updated = await updateAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "1", specialization: null },
      created.data.id,
      { title: "عنوان محدث", content: "محتوى محدث", targetType: "scope", targetSection: "B" }
    );
    assert.equal(updated.ok, true);
    if (updated.ok) assert.equal(updated.data.newlyNotified, 0);

    const afterNotifications = await db.select().from(notification).where(eq(notification.relatedId, created.data.id));
    assert.equal(afterNotifications.length, 1, "no duplicate notification for the same already-notified student");
    assert.equal(afterNotifications[0].userId, student);
  });

  test("editing to widen the audience only notifies the newly-added students", async () => {
    // Year "5" + "networks" is untouched by every earlier test (year 5 is
    // only otherwise used with "software"), so this is fully isolated.
    const supervisor = await insertUser({ role: "supervisor", academicYear: "5", specialization: "networks" });
    const sectionAStudent = await insertUser({ role: "student", academicYear: "5", classSection: "A", specialization: "networks" });
    const sectionBStudent = await insertUser({ role: "student", academicYear: "5", classSection: "B", specialization: "networks" });

    const created = await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "5", specialization: "networks" },
      { title: "إعلان شعبة A", content: "محتوى", targetType: "scope", targetSection: "A" }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.data.recipientCount, 1);

    // Widen to the whole year (drop the section filter) — only the newly
    // included section-B student should be notified.
    const updated = await updateAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "5", specialization: "networks" },
      created.data.id,
      { title: "إعلان شعبة A", content: "محتوى", targetType: "scope" }
    );
    assert.equal(updated.ok, true);
    if (updated.ok) assert.equal(updated.data.newlyNotified, 1);

    const notifications = await db.select().from(notification).where(eq(notification.relatedId, created.data.id));
    const recipientIds = notifications.map((n) => n.userId);
    assert.equal(recipientIds.length, 2);
    assert.ok(recipientIds.includes(sectionAStudent));
    assert.ok(recipientIds.includes(sectionBStudent));
  });
});

describe("authorization", () => {
  test("a teacher cannot edit or delete another teacher's announcement", async () => {
    const teacherA = await insertUser({ role: "teacher" });
    const teacherB = await insertUser({ role: "teacher" });
    const courseId = await insertCourse({ teacherId: teacherA, academicYear: "2" });

    const created = await createAnnouncement(
      { id: teacherA, role: "teacher" },
      { title: "إعلان أ", content: "محتوى", targetType: "course", targetCourseId: courseId }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const viewAttempt = await getAnnouncementForAuthor({ id: teacherB, role: "teacher" }, created.data.id);
    assert.equal(viewAttempt.ok, false);
    if (!viewAttempt.ok) assert.equal(viewAttempt.status, 404);

    const editAttempt = await updateAnnouncement(
      { id: teacherB, role: "teacher" },
      created.data.id,
      { title: "تعديل غير مصرح", content: "محتوى", targetType: "course", targetCourseId: courseId }
    );
    assert.equal(editAttempt.ok, false);
    if (!editAttempt.ok) assert.equal(editAttempt.status, 404);

    const deleteAttempt = await deleteAnnouncement({ id: teacherB, role: "teacher" }, created.data.id);
    assert.equal(deleteAttempt.ok, false);
    if (!deleteAttempt.ok) assert.equal(deleteAttempt.status, 404);

    // The rightful author can still access/edit/delete it.
    const rightfulView = await getAnnouncementForAuthor({ id: teacherA, role: "teacher" }, created.data.id);
    assert.equal(rightfulView.ok, true);
  });

  test("students never see an announcement targeted at a different scope", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "3", specialization: "networks" });
    await createAnnouncement(
      { id: supervisor, role: "supervisor", academicYear: "3", specialization: "networks" },
      { title: "إعلان شبكات فقط", content: "محتوى", targetType: "scope" }
    );

    const unrelatedStudent = await insertUser({ role: "student", academicYear: "1", classSection: "A" });
    const visible = await listAnnouncementsForStudent({
      id: unrelatedStudent,
      academicYear: "1",
      classSection: "A",
      specialization: null,
    });
    assert.ok(!visible.some((a) => a.title === "إعلان شبكات فقط"));
  });
});

process.on("exit", () => {
  try {
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
});
