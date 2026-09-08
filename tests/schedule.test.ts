import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = mkdtempSync(join(tmpdir(), "schedule-test-"));
const dbPath = join(tmpDir, "test.db");

process.env.DATABASE_URL = dbPath;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.EMAIL_PROVIDER = "console";

execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], {
  env: { ...process.env },
});

const { db } = await import("@/lib/db");
const { user, course, availability, scheduleEntry, notification } = await import("@/lib/db/schema");
const { eq, and } = await import("drizzle-orm");
const {
  generateSchedule,
  publishSchedule,
  getStudentSchedule,
  getSupervisorSchedule,
} = await import("@/lib/schedule-service");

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

async function insertCourse(overrides: {
  academicYear: string; semester: string; classSection: string; specialization?: string | null; teacherId: string;
}) {
  const id = uid("course");
  const now = new Date();
  await db.insert(course).values({
    id,
    name: `Course ${id}`,
    code: null,
    academicYear: overrides.academicYear,
    semester: overrides.semester,
    classSection: overrides.classSection,
    specialization: overrides.specialization ?? null,
    teacherId: overrides.teacherId,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

async function insertAvailability(userId: string, dayOfWeek: string, startTime: string, endTime: string) {
  await db.insert(availability).values({
    id: uid("avail"), userId, dayOfWeek, startTime, endTime, createdAt: new Date(),
  });
}

const actor = { id: await insertUser({ role: "admin" }) };

describe("student cannot view another academic scope", () => {
  test("a student only sees entries for their own year/section/specialization", async () => {
    const teacherA = await insertUser({ role: "teacher" });
    const teacherB = await insertUser({ role: "teacher" });
    const courseA = await insertCourse({ academicYear: "2", semester: "1", classSection: "A", teacherId: teacherA });
    const courseB = await insertCourse({ academicYear: "3", semester: "1", classSection: "A", specialization: "software", teacherId: teacherB });
    const now = new Date();
    await db.insert(scheduleEntry).values([
      { id: uid("se"), academicYear: "2", semester: "1", classSection: "A", specialization: null, dayOfWeek: "sunday", startTime: "09:00", endTime: "10:00", courseId: courseA, teacherId: teacherA, assistantId: null, room: null, createdAt: now },
      { id: uid("se"), academicYear: "3", semester: "1", classSection: "A", specialization: "software", dayOfWeek: "sunday", startTime: "09:00", endTime: "10:00", courseId: courseB, teacherId: teacherB, assistantId: null, room: null, createdAt: now },
    ]);

    const myEntries = await getStudentSchedule({ academicYear: "2", classSection: "A", specialization: null });
    assert.equal(myEntries.length, 1);
    assert.equal(myEntries[0].courseName, `Course ${courseA}`);

    const otherEntries = await getStudentSchedule({ academicYear: "3", classSection: "A", specialization: "networks" });
    assert.equal(otherEntries.length, 0, "a networks student must not see a software-only entry for the same year/section");
  });
});

describe("supervisor cannot view another assigned scope", () => {
  test("a supervisor only ever sees entries for their own resolved academic year and specialization", async () => {
    const teacherA = await insertUser({ role: "teacher" });
    const teacherB = await insertUser({ role: "teacher" });
    const courseA = await insertCourse({ academicYear: "4", semester: "1", classSection: "B", specialization: "networks", teacherId: teacherA });
    const courseB = await insertCourse({ academicYear: "5", semester: "1", classSection: "B", specialization: "software", teacherId: teacherB });
    const now = new Date();
    await db.insert(scheduleEntry).values([
      { id: uid("se"), academicYear: "4", semester: "1", classSection: "B", specialization: "networks", dayOfWeek: "monday", startTime: "10:00", endTime: "11:00", courseId: courseA, teacherId: teacherA, assistantId: null, room: null, createdAt: now },
      { id: uid("se"), academicYear: "5", semester: "1", classSection: "B", specialization: "software", dayOfWeek: "monday", startTime: "10:00", endTime: "11:00", courseId: courseB, teacherId: teacherB, assistantId: null, room: null, createdAt: now },
    ]);

    // The function's signature only ever accepts the caller's *own* resolved
    // scope — there is no year/specialization parameter a caller could
    // override to reach another supervisor's scope.
    const result = await getSupervisorSchedule({ academicYear: "4", specialization: "networks" }, {});
    assert.equal(result.entries.length, 1);
    assert.equal(result.entries[0].courseName, `Course ${courseA}`);
  });
});

describe("generator conflict detection", () => {
  test("teacher conflict: two courses for the same teacher only overlapping slot yields one scheduled, one unscheduled", async () => {
    const teacher = await insertUser({ role: "teacher" });
    const courseA = await insertCourse({ academicYear: "1", semester: "1", classSection: "A", teacherId: teacher });
    const courseB = await insertCourse({ academicYear: "1", semester: "1", classSection: "A", teacherId: teacher });
    await insertAvailability(teacher, "sunday", "09:00", "10:00");

    const result = await generateSchedule({ academicYear: "1", semester: "1", classSection: "A", courseIds: [courseA, courseB] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.data.entries.length, 1, "only one of the two same-teacher courses can be scheduled into the single slot");
    assert.equal(result.data.unscheduled.length, 1);
    assert.match(result.data.unscheduled[0].reason, /مشغولة|تتعارض/);
  });

  test("cohort conflict: two different teachers' courses for the same year/section/specialization cannot both take the only shared slot", async () => {
    const teacherA = await insertUser({ role: "teacher" });
    const teacherB = await insertUser({ role: "teacher" });
    const courseA = await insertCourse({ academicYear: "2", semester: "1", classSection: "C", teacherId: teacherA });
    const courseB = await insertCourse({ academicYear: "2", semester: "1", classSection: "C", teacherId: teacherB });
    await insertAvailability(teacherA, "tuesday", "11:00", "12:00");
    await insertAvailability(teacherB, "tuesday", "11:00", "12:00");

    const result = await generateSchedule({ academicYear: "2", semester: "1", classSection: "C", courseIds: [courseA, courseB] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.data.entries.length, 1, "the cohort cannot attend two different courses at the same time");
    assert.equal(result.data.unscheduled.length, 1);
  });

  test("a common (null-specialization) course blocks both specialization tracks of the same year/section", async () => {
    const teacherCommon = await insertUser({ role: "teacher" });
    const teacherSoftware = await insertUser({ role: "teacher" });
    const commonCourse = await insertCourse({ academicYear: "3", semester: "1", classSection: "A", specialization: null, teacherId: teacherCommon });
    const softwareCourse = await insertCourse({ academicYear: "3", semester: "1", classSection: "A", specialization: "software", teacherId: teacherSoftware });
    await insertAvailability(teacherCommon, "wednesday", "08:00", "09:00");
    await insertAvailability(teacherSoftware, "wednesday", "08:00", "09:00");

    const result = await generateSchedule({ academicYear: "3", semester: "1", classSection: "A", courseIds: [commonCourse, softwareCourse] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.data.entries.length, 1, "software students attend the common course too, so it must block their specific-track slot");
  });
});

describe("publish: duplicate-save prevention and replacement", () => {
  test("publishing the same generated schedule twice does not duplicate rows or notifications", async () => {
    const teacher = await insertUser({ role: "teacher" });
    const student = await insertUser({ role: "student", academicYear: "1", classSection: "A" });
    const courseId = await insertCourse({ academicYear: "1", semester: "1", classSection: "A", teacherId: teacher });
    await insertAvailability(teacher, "sunday", "09:00", "10:00");

    const gen = await generateSchedule({ academicYear: "1", semester: "1", classSection: "A", courseIds: [courseId] });
    assert.equal(gen.ok, true);
    if (!gen.ok) return;

    const entries = gen.data.entries.map((e) => ({
      courseId: e.courseId, dayOfWeek: e.dayOfWeek, startTime: e.startTime, endTime: e.endTime,
      teacherId: e.teacherId, assistantId: e.assistantId, room: e.room,
    }));

    const first = await publishSchedule(actor, { academicYear: "1", semester: "1", classSection: "A", entries });
    assert.equal(first.ok, true);
    if (first.ok) assert.equal(first.data.changed, true);

    const rowsAfterFirst = await db.select().from(scheduleEntry).where(eq(scheduleEntry.courseId, courseId));
    assert.equal(rowsAfterFirst.length, 1);

    const notificationsAfterFirst = await db.select().from(notification).where(eq(notification.userId, student));
    assert.equal(notificationsAfterFirst.length, 1, "the student in scope should be notified once");

    // Publish the exact same schedule again.
    const second = await publishSchedule(actor, { academicYear: "1", semester: "1", classSection: "A", entries });
    assert.equal(second.ok, true);
    if (second.ok) assert.equal(second.data.changed, false, "re-publishing an identical schedule must be detected as unchanged");

    const rowsAfterSecond = await db.select().from(scheduleEntry).where(eq(scheduleEntry.courseId, courseId));
    assert.equal(rowsAfterSecond.length, 1, "must not duplicate the row");

    const notificationsAfterSecond = await db.select().from(notification).where(eq(notification.userId, student));
    assert.equal(notificationsAfterSecond.length, 1, "an unchanged re-publish must not create a duplicate notification");
  });

  test("publishing a different schedule for the same scope replaces the old entries rather than appending", async () => {
    const teacher = await insertUser({ role: "teacher" });
    const courseId = await insertCourse({ academicYear: "1", semester: "2", classSection: "B", teacherId: teacher });
    await insertAvailability(teacher, "sunday", "09:00", "10:00");
    await insertAvailability(teacher, "monday", "13:00", "14:00");

    const firstEntries = [{ courseId, dayOfWeek: "sunday", startTime: "09:00", endTime: "10:00", teacherId: teacher, assistantId: null, room: null }];
    const firstPublish = await publishSchedule(actor, { academicYear: "1", semester: "2", classSection: "B", entries: firstEntries });
    assert.equal(firstPublish.ok, true);

    const afterFirst = await db.select().from(scheduleEntry).where(and(eq(scheduleEntry.academicYear, "1"), eq(scheduleEntry.semester, "2"), eq(scheduleEntry.classSection, "B")));
    assert.equal(afterFirst.length, 1);
    assert.equal(afterFirst[0].dayOfWeek, "sunday");

    const secondEntries = [{ courseId, dayOfWeek: "monday", startTime: "13:00", endTime: "14:00", teacherId: teacher, assistantId: null, room: null }];
    const secondPublish = await publishSchedule(actor, { academicYear: "1", semester: "2", classSection: "B", entries: secondEntries });
    assert.equal(secondPublish.ok, true);
    if (secondPublish.ok) assert.equal(secondPublish.data.changed, true);

    const afterSecond = await db.select().from(scheduleEntry).where(and(eq(scheduleEntry.academicYear, "1"), eq(scheduleEntry.semester, "2"), eq(scheduleEntry.classSection, "B")));
    assert.equal(afterSecond.length, 1, "the old entry must be replaced, not accumulated alongside the new one");
    assert.equal(afterSecond[0].dayOfWeek, "monday");
  });
});

describe("notifications on schedule changes", () => {
  test("only students in the affected scope are notified, and the affected teacher is notified when their session changes", async () => {
    const teacherA = await insertUser({ role: "teacher" });
    const studentInScope = await insertUser({ role: "student", academicYear: "4", classSection: "A" });
    const studentOutOfScope = await insertUser({ role: "student", academicYear: "4", classSection: "B" });
    const courseId = await insertCourse({ academicYear: "4", semester: "1", classSection: "A", teacherId: teacherA });
    await insertAvailability(teacherA, "thursday", "09:00", "10:00");

    const entries = [{ courseId, dayOfWeek: "thursday", startTime: "09:00", endTime: "10:00", teacherId: teacherA, assistantId: null, room: null }];
    const result = await publishSchedule(actor, { academicYear: "4", semester: "1", classSection: "A", entries });
    assert.equal(result.ok, true);

    const inScopeNotifs = await db.select().from(notification).where(eq(notification.userId, studentInScope));
    const outOfScopeNotifs = await db.select().from(notification).where(eq(notification.userId, studentOutOfScope));
    const teacherNotifs = await db.select().from(notification).where(eq(notification.userId, teacherA));

    assert.equal(inScopeNotifs.length, 1);
    assert.equal(outOfScopeNotifs.length, 0, "a student in a different section must not be notified");
    assert.equal(teacherNotifs.length, 1);
  });
});

process.on("exit", () => {
  try {
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
});
