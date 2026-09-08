import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import {
  ACADEMIC_YEARS,
  isAcademicYear,
  isClassSection,
  isSpecialization,
  normalizeAcademicYear,
  normalizeSpecialization,
  requiresSpecialization,
  getAcademicYearLabel,
  getSemesterLabel,
  getSpecializationLabel,
} from "../lib/academic.ts";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function dirname(p: string): string {
  return p.replace(/[/\\][^/\\]*$/, "");
}

describe("canonical academic model — pure helpers", () => {
  test("normalizeAcademicYear converts every legacy Arabic label to its canonical numeric value", () => {
    assert.equal(normalizeAcademicYear("السنة الأولى"), "1");
    assert.equal(normalizeAcademicYear("السنة الثانية"), "2");
    assert.equal(normalizeAcademicYear("السنة الثالثة"), "3");
    assert.equal(normalizeAcademicYear("السنة الرابعة"), "4");
    assert.equal(normalizeAcademicYear("السنة الخامسة"), "5");
  });

  test("normalizeAcademicYear passes already-canonical values through unchanged", () => {
    for (const y of ACADEMIC_YEARS) {
      assert.equal(normalizeAcademicYear(y), y);
    }
  });

  test("normalizeAcademicYear refuses to guess unrecognized values", () => {
    assert.equal(normalizeAcademicYear("year three"), null);
    assert.equal(normalizeAcademicYear("3rd"), null);
    assert.equal(normalizeAcademicYear(""), null);
    assert.equal(normalizeAcademicYear(null), null);
    assert.equal(normalizeAcademicYear(undefined), null);
  });

  test("a third-year student matches third-year courses regardless of legacy storage format", () => {
    const studentYearLegacy = normalizeAcademicYear("السنة الثالثة"); // legacy Arabic label
    const courseYearCanonical = normalizeAcademicYear("3"); // already canonical
    assert.equal(studentYearLegacy, courseYearCanonical);
    assert.equal(studentYearLegacy, "3");
  });

  test("students never match a course from a different academic year", () => {
    const studentYear = normalizeAcademicYear("السنة الثانية");
    const otherCourseYear = normalizeAcademicYear("السنة الثالثة");
    assert.notEqual(studentYear, otherCourseYear);
  });

  test("fifth academic year is a first-class canonical value", () => {
    assert.ok(ACADEMIC_YEARS.includes("5"));
    assert.equal(isAcademicYear("5"), true);
    assert.equal(getAcademicYearLabel("5"), "السنة الخامسة");
    assert.equal(normalizeAcademicYear("السنة الخامسة"), "5");
  });

  test("isAcademicYear / isClassSection / isSpecialization reject garbage input", () => {
    assert.equal(isAcademicYear("6"), false);
    assert.equal(isAcademicYear("السنة الأولى"), false); // must be canonical, not a label
    assert.equal(isClassSection("1"), false); // legacy numeric section is not canonical
    assert.equal(isClassSection("D"), false);
    assert.equal(isSpecialization("برمجيات"), false); // must be canonical, not a label
  });

  test("requiresSpecialization applies only to years 3-5", () => {
    assert.equal(requiresSpecialization("1"), false);
    assert.equal(requiresSpecialization("2"), false);
    assert.equal(requiresSpecialization("3"), true);
    assert.equal(requiresSpecialization("4"), true);
    assert.equal(requiresSpecialization("5"), true);
    assert.equal(requiresSpecialization(null), false);
  });

  test("specialization filtering: a null course specialization is open to all specializations", () => {
    // Mirrors the `or(isNull(course.specialization), eq(course.specialization, u.specialization))`
    // condition used by every student-facing API route.
    function courseVisible(courseSpecialization: string | null, studentSpecialization: string | null) {
      return courseSpecialization === null || courseSpecialization === studentSpecialization;
    }

    assert.equal(courseVisible(null, "software"), true);
    assert.equal(courseVisible(null, null), true);
    assert.equal(courseVisible("software", "software"), true);
    assert.equal(courseVisible("software", "networks"), false);
    assert.equal(courseVisible("networks", null), false);
  });

  test("normalizeSpecialization accepts canonical values and known Arabic labels only", () => {
    assert.equal(normalizeSpecialization("software"), "software");
    assert.equal(normalizeSpecialization("هندسة البرمجيات"), "software");
    assert.equal(normalizeSpecialization("هندسة الشبكات"), "networks");
    assert.equal(normalizeSpecialization("something else"), null);
  });

  test("getSemesterLabel / getSpecializationLabel never leak raw identifiers for valid input", () => {
    assert.equal(getSemesterLabel("1"), "الفصل الأول");
    assert.equal(getSpecializationLabel("networks"), "هندسة الشبكات");
  });

  // Audience-filter validation (validateAudienceFilter, the all/scope/course
  // model that superseded the old single-dimension targetType) is tested in
  // tests/announcements.test.ts, since it lives in lib/audience.ts which
  // imports the db module and needs the isolated test-DB setup that file
  // already provides.
});

describe("seed data and migration — canonical format on real SQLite", () => {
  test("setup-db + migration + seed produce only canonical academic values", () => {
    const tmpDir = mkdtempSync(join(tmpdir(), "academic-scope-test-"));
    const dbPath = join(tmpDir, "test.db");
    const env = { ...process.env, DATABASE_URL: dbPath };

    try {
      execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], { env });
      execFileSync(process.execPath, [join(rootDir, "scripts/seed.mjs")], { env });

      const db = new DatabaseSync(dbPath);

      const users = db
        .prepare(`SELECT role, academic_year, class_section, specialization FROM user WHERE role = 'student'`)
        .all() as { role: string; academic_year: string | null; class_section: string | null; specialization: string | null }[];

      assert.ok(users.length >= 2, "expected at least 2 seeded students (including a 5th-year student)");
      for (const u of users) {
        if (u.academic_year !== null) assert.ok(isAcademicYear(u.academic_year), `bad academic_year: ${u.academic_year}`);
        if (u.class_section !== null) assert.ok(isClassSection(u.class_section), `bad class_section: ${u.class_section}`);
        if (u.specialization !== null) assert.ok(isSpecialization(u.specialization), `bad specialization: ${u.specialization}`);
      }

      const fifthYearStudent = users.find((u) => u.academic_year === "5");
      assert.ok(fifthYearStudent, "seed must include a 5th-year student to prove year 5 can be saved and queried");
      assert.equal(fifthYearStudent!.specialization, "software");

      const courses = db
        .prepare(`SELECT academic_year, class_section, specialization FROM course`)
        .all() as { academic_year: string; class_section: string | null; specialization: string | null }[];

      assert.ok(courses.length >= 3);
      for (const c of courses) {
        assert.ok(isAcademicYear(c.academic_year), `bad course academic_year: ${c.academic_year}`);
        if (c.class_section !== null) assert.ok(isClassSection(c.class_section), `bad course class_section: ${c.class_section}`);
        if (c.specialization !== null) assert.ok(isSpecialization(c.specialization), `bad course specialization: ${c.specialization}`);
      }

      const fifthYearCourse = courses.find((c) => c.academic_year === "5");
      assert.ok(fifthYearCourse, "seed must include a 5th-year course");
      assert.equal(fifthYearCourse!.specialization, "software");

      const majorColumnStillExists = db
        .prepare(`SELECT COUNT(*) AS c FROM pragma_table_info('user') WHERE name = 'major'`)
        .get() as { c: number };
      assert.equal(majorColumnStillExists.c, 0, "dead `major` column should have been dropped by the migration");

      db.close();
    } finally {
      try {
        rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // Best-effort cleanup — Windows can transiently hold a lock on the
        // just-closed sqlite file (AV scan, delayed handle release). The OS
        // temp dir will be reclaimed eventually; this must not fail the test.
      }
    }
  });

  test("migration converts legacy Arabic academicYear values so student/course rows match again", () => {
    const tmpDir = mkdtempSync(join(tmpdir(), "academic-scope-migrate-test-"));
    const dbPath = join(tmpDir, "test.db");
    const env = { ...process.env, DATABASE_URL: dbPath };

    try {
      // Build a pre-migration schema by hand (no CHECK constraints yet —
      // mirrors a database created before this task added them) so we can
      // insert the legacy Arabic value the migration is meant to fix.
      const legacyDb = new DatabaseSync(dbPath);
      legacyDb.exec(`
        CREATE TABLE "user" (
          "id" TEXT PRIMARY KEY NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL UNIQUE,
          "email_verified" INTEGER NOT NULL DEFAULT 0, "image" TEXT,
          "role" TEXT NOT NULL DEFAULT 'student', "student_id" TEXT,
          "academic_year" TEXT, "major" TEXT, "class_section" TEXT, "department" TEXT,
          "created_at" INTEGER NOT NULL, "updated_at" INTEGER NOT NULL
        );
        CREATE TABLE "course" (
          "id" TEXT PRIMARY KEY NOT NULL, "name" TEXT NOT NULL, "code" TEXT,
          "academic_year" TEXT NOT NULL, "semester" TEXT NOT NULL, "class_section" TEXT,
          "teacher_id" TEXT NOT NULL REFERENCES "user"("id"),
          "status" TEXT NOT NULL DEFAULT 'active',
          "created_at" INTEGER NOT NULL, "updated_at" INTEGER NOT NULL
        );
        CREATE TABLE "announcement" (
          "id" TEXT PRIMARY KEY NOT NULL, "title" TEXT NOT NULL, "content" TEXT NOT NULL,
          "author_id" TEXT NOT NULL REFERENCES "user"("id"), "author_role" TEXT NOT NULL,
          "target_type" TEXT NOT NULL DEFAULT 'all', "target_year" TEXT, "target_section" TEXT,
          "target_course_id" TEXT REFERENCES "course"("id"), "target_semester" TEXT,
          "created_at" INTEGER NOT NULL, "updated_at" INTEGER NOT NULL
        );
        CREATE TABLE "schedule_entry" (
          "id" TEXT PRIMARY KEY NOT NULL, "academic_year" TEXT NOT NULL, "semester" TEXT NOT NULL,
          "class_section" TEXT NOT NULL, "day_of_week" TEXT NOT NULL,
          "start_time" TEXT NOT NULL, "end_time" TEXT NOT NULL,
          "course_id" TEXT NOT NULL REFERENCES "course"("id"), "teacher_id" TEXT NOT NULL REFERENCES "user"("id"),
          "assistant_id" TEXT, "room" TEXT, "created_at" INTEGER NOT NULL
        );
      `);
      legacyDb.close();

      const db = new DatabaseSync(dbPath);
      const now = Math.floor(Date.now() / 1000);
      const studentId = randomUUID();
      const teacherId = randomUUID();
      const courseId = randomUUID();

      // Simulate the exact bug this task fixes: student stored with a legacy
      // Arabic label while the course already uses the canonical numeric value.
      db.prepare(
        `INSERT INTO user (id, name, email, email_verified, role, academic_year, class_section, created_at, updated_at)
         VALUES (?, 'Legacy Student', 'legacy-student@example.com', 1, 'student', 'السنة الثالثة', 'A', ?, ?)`
      ).run(studentId, now, now);
      db.prepare(
        `INSERT INTO user (id, name, email, email_verified, role, created_at, updated_at)
         VALUES (?, 'Teacher', 'legacy-teacher@example.com', 1, 'teacher', ?, ?)`
      ).run(teacherId, now, now);
      db.prepare(
        `INSERT INTO course (id, name, academic_year, semester, class_section, teacher_id, status, created_at, updated_at)
         VALUES (?, 'Legacy Course', '3', '1', 'A', ?, 'active', ?, ?)`
      ).run(courseId, teacherId, now, now);
      db.close();

      execFileSync(process.execPath, [join(rootDir, "scripts/migrate-academic-scope.mjs")], { env });

      const db2 = new DatabaseSync(dbPath);
      const student = db2.prepare(`SELECT academic_year FROM user WHERE id = ?`).get(studentId) as { academic_year: string };
      const course = db2.prepare(`SELECT academic_year FROM course WHERE id = ?`).get(courseId) as { academic_year: string };
      db2.close();

      assert.equal(student.academic_year, "3");
      assert.equal(course.academic_year, "3");
      assert.equal(student.academic_year, course.academic_year, "student and course must match after migration");
    } finally {
      try {
        rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // Best-effort cleanup — Windows can transiently hold a lock on the
        // just-closed sqlite file (AV scan, delayed handle release). The OS
        // temp dir will be reclaimed eventually; this must not fail the test.
      }
    }
  });
});
