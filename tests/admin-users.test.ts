import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = mkdtempSync(join(tmpdir(), "admin-users-test-"));
const dbPath = join(tmpDir, "test.db");

process.env.DATABASE_URL = dbPath;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.EMAIL_PROVIDER = "console";

execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], {
  env: { ...process.env },
});

const { db } = await import("@/lib/db");
const { user, request, courseAssistant, course } = await import("@/lib/db/schema");
const { eq, and, isNull } = await import("drizzle-orm");
const {
  createManagedUser,
  updateManagedUser,
  setManagedUserActive,
  deleteManagedUser,
  getUserDetail,
  isManagedRole,
} = await import("@/lib/admin-users-service");

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}-${seq}-${randomUUID().slice(0, 8)}`;
}

async function insertUser(overrides: Partial<{
  role: "student" | "teacher" | "assistant" | "supervisor" | "admin";
  academicYear: string | null;
  specialization: string | null;
  isActive: boolean;
  studentId: string | null;
  email: string;
}>) {
  const id = uid("u");
  const now = new Date();

  // Free up the (year, specialization) supervisor scope first — the DB-level
  // uniqueness constraint spans the whole shared test database.
  if (overrides.role === "supervisor" && overrides.academicYear) {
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
    email: overrides.email ?? `${id}@example.com`,
    emailVerified: true,
    role: overrides.role ?? "student",
    isActive: overrides.isActive ?? true,
    studentId: overrides.studentId ?? null,
    academicYear: overrides.academicYear ?? null,
    classSection: null,
    specialization: overrides.specialization ?? null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

// audit_log.actor_id is a real FK against user.id, so the acting admin must
// exist as an actual row rather than a synthetic id.
const actorId = await insertUser({ role: "admin" });
const actor = { id: actorId };

describe("student creation and editing", () => {
  test("creates a student with valid academic scope", async () => {
    const result = await createManagedUser(actor, {
      name: "طالب جديد",
      email: `${uid("student")}@example.com`,
      password: "password123",
      role: "student",
      studentId: uid("SID"),
      academicYear: "1",
      classSection: "A",
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;

    const [row] = await db.select().from(user).where(eq(user.id, result.data.id));
    assert.equal(row.role, "student");
    assert.equal(row.academicYear, "1");
    assert.equal(row.classSection, "A");
  });

  test("editing a student updates academic information", async () => {
    const studentId = uid("SID");
    const created = await createManagedUser(actor, {
      name: "طالب قابل للتعديل",
      email: `${uid("student")}@example.com`,
      password: "password123",
      role: "student",
      studentId,
      academicYear: "1",
      classSection: "A",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const updated = await updateManagedUser(actor, created.data.id, {
      name: "طالب بعد التعديل",
      email: `${uid("student")}@example.com`,
      studentId,
      academicYear: "3",
      classSection: "B",
      specialization: "software",
    });
    assert.equal(updated.ok, true);

    const [row] = await db.select().from(user).where(eq(user.id, created.data.id));
    assert.equal(row.name, "طالب بعد التعديل");
    assert.equal(row.academicYear, "3");
    assert.equal(row.classSection, "B");
    assert.equal(row.specialization, "software");
  });

  test("year 3 student without a specialization is rejected", async () => {
    const result = await createManagedUser(actor, {
      name: "طالب بدون تخصص",
      email: `${uid("student")}@example.com`,
      password: "password123",
      role: "student",
      studentId: uid("SID"),
      academicYear: "3",
      classSection: "A",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 400);
  });
});

describe("duplicate student ID rejection", () => {
  test("cannot create a second student with the same student ID", async () => {
    const studentId = uid("DUPID");
    const first = await createManagedUser(actor, {
      name: "الطالب الأول",
      email: `${uid("s1")}@example.com`,
      password: "password123",
      role: "student",
      studentId,
      academicYear: "1",
      classSection: "A",
    });
    assert.equal(first.ok, true);

    const second = await createManagedUser(actor, {
      name: "الطالب الثاني",
      email: `${uid("s2")}@example.com`,
      password: "password123",
      role: "student",
      studentId,
      academicYear: "1",
      classSection: "B",
    });
    assert.equal(second.ok, false);
    if (!second.ok) {
      assert.equal(second.status, 409);
      assert.match(second.error, /الرقم الجامعي/);
    }
  });

  test("cannot edit a student's ID to collide with another student's ID", async () => {
    const studentIdA = uid("IDA");
    const studentIdB = uid("IDB");
    const a = await createManagedUser(actor, {
      name: "أ", email: `${uid("a")}@example.com`, password: "password123",
      role: "student", studentId: studentIdA, academicYear: "1", classSection: "A",
    });
    const b = await createManagedUser(actor, {
      name: "ب", email: `${uid("b")}@example.com`, password: "password123",
      role: "student", studentId: studentIdB, academicYear: "1", classSection: "A",
    });
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    if (!a.ok || !b.ok) return;

    const result = await updateManagedUser(actor, b.data.id, {
      name: "ب", email: `${uid("b2")}@example.com`,
      studentId: studentIdA, academicYear: "1", classSection: "A",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 409);
  });
});

describe("supervisor scope conflict", () => {
  test("cannot create two active supervisors for the same year and specialization", async () => {
    const first = await createManagedUser(actor, {
      name: "مشرف أول", email: `${uid("sup1")}@example.com`, password: "password123",
      role: "supervisor", academicYear: "4", specialization: "networks",
    });
    assert.equal(first.ok, true);

    const second = await createManagedUser(actor, {
      name: "مشرف ثانٍ", email: `${uid("sup2")}@example.com`, password: "password123",
      role: "supervisor", academicYear: "4", specialization: "networks",
    });
    assert.equal(second.ok, false);
    if (!second.ok) {
      assert.equal(second.status, 409);
      assert.match(second.error, /مشرف/);
    }
  });

  test("editing a supervisor's scope to collide with another active supervisor is rejected", async () => {
    const supA = await createManagedUser(actor, {
      name: "مشرف A", email: `${uid("supA")}@example.com`, password: "password123",
      role: "supervisor", academicYear: "5", specialization: "software",
    });
    const supB = await createManagedUser(actor, {
      name: "مشرف B", email: `${uid("supB")}@example.com`, password: "password123",
      role: "supervisor", academicYear: "5", specialization: "networks",
    });
    assert.equal(supA.ok, true);
    assert.equal(supB.ok, true);
    if (!supA.ok || !supB.ok) return;

    const result = await updateManagedUser(actor, supB.data.id, {
      name: "مشرف B", email: `${uid("supB2")}@example.com`,
      academicYear: "5", specialization: "software",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 409);
  });

  test("changing a supervisor's scope only affects future routing, not historical requests", async () => {
    const supervisorId = await insertUser({ role: "supervisor", academicYear: "2" });
    const studentId = await insertUser({ role: "student", academicYear: "2" });
    const now = new Date();
    const requestId = uid("req");
    await db.insert(request).values({
      id: requestId,
      studentId,
      supervisorId,
      category: "academic_request",
      type: "general-request",
      fieldsJson: "{}",
      status: "new",
      academicYear: "2",
      classSection: null,
      specialization: null,
      createdAt: now,
      updatedAt: now,
    });

    const result = await updateManagedUser(actor, supervisorId, {
      name: "مشرف بعد التغيير", email: `${uid("changed")}@example.com`, academicYear: "1",
    });
    assert.equal(result.ok, true);

    const [row] = await db.select().from(request).where(eq(request.id, requestId));
    assert.equal(row.supervisorId, supervisorId, "historical request must keep its original supervisor snapshot");
    assert.equal(row.academicYear, "2", "historical request's academic-year snapshot must not change");
  });
});

describe("role-escalation rejection (defense in depth for non-admin callers)", () => {
  test("isManagedRole rejects 'admin' and arbitrary values", () => {
    assert.equal(isManagedRole("admin"), false);
    assert.equal(isManagedRole("superadmin"), false);
    assert.equal(isManagedRole(""), false);
    assert.equal(isManagedRole(null), false);
    assert.equal(isManagedRole("student"), true);
    assert.equal(isManagedRole("supervisor"), true);
  });

  test("createManagedUser refuses to create an admin account", async () => {
    const result = await createManagedUser(actor, {
      name: "محاولة تصعيد", email: `${uid("escalate")}@example.com`, password: "password123",
      role: "admin",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 400);
  });

  test("updateManagedUser always refuses to edit an admin account", async () => {
    const adminId = await insertUser({ role: "admin" });
    const updateResult = await updateManagedUser(actor, adminId, { name: "اسم جديد", email: "x@example.com" });
    assert.equal(updateResult.ok, false);
    if (!updateResult.ok) assert.equal(updateResult.status, 403);
  });
});

describe("safe deactivation and deletion", () => {
  test("deleting a student with an existing request is rejected, listing the dependency", async () => {
    const studentId = uid("SID2");
    const created = await createManagedUser(actor, {
      name: "طالب لديه طلب", email: `${uid("depstu")}@example.com`, password: "password123",
      role: "student", studentId, academicYear: "1", classSection: "A",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const now = new Date();
    await db.insert(request).values({
      id: uid("req2"),
      studentId: created.data.id,
      supervisorId: null,
      category: "academic_request",
      type: "general-request",
      fieldsJson: "{}",
      status: "new",
      academicYear: "1",
      classSection: "A",
      specialization: null,
      createdAt: now,
      updatedAt: now,
    });

    const deleteResult = await deleteManagedUser(actor, created.data.id);
    assert.equal(deleteResult.ok, false);
    if (!deleteResult.ok) {
      assert.equal(deleteResult.status, 409);
      assert.match(deleteResult.error, /طلبات/);
    }

    // Deactivation must still succeed as the safe alternative.
    const deactivateResult = await setManagedUserActive(actor, created.data.id, false);
    assert.equal(deactivateResult.ok, true);
    const [row] = await db.select().from(user).where(eq(user.id, created.data.id));
    assert.equal(row.isActive, false);
  });

  test("a student account with no dependent data can be hard-deleted", async () => {
    const created = await createManagedUser(actor, {
      name: "طالب بلا بيانات", email: `${uid("nodep")}@example.com`, password: "password123",
      role: "student", studentId: uid("SID3"), academicYear: "1", classSection: "A",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const deleteResult = await deleteManagedUser(actor, created.data.id);
    assert.equal(deleteResult.ok, true);

    const rows = await db.select().from(user).where(eq(user.id, created.data.id));
    assert.equal(rows.length, 0);
  });
});

describe("assistant course assignment", () => {
  test("an assistant's assigned courses are reflected in their detail view", async () => {
    const teacherId = await insertUser({ role: "teacher" });
    const assistantId = await insertUser({ role: "assistant" });
    const now = new Date();
    const courseId = uid("course");
    await db.insert(course).values({
      id: courseId, name: "مادة تجريبية", code: "CS101",
      academicYear: "2", semester: "1", classSection: null, specialization: null,
      teacherId, status: "active", createdAt: now, updatedAt: now,
    });
    await db.insert(courseAssistant).values({ id: uid("ca"), courseId, assistantId, createdAt: now });

    const detail = await getUserDetail(assistantId);
    assert.equal(detail.ok, true);
    if (!detail.ok) return;
    const courses = detail.data.courses as { id: string; name: string }[];
    assert.equal(courses.length, 1);
    assert.equal(courses[0].id, courseId);
  });

  test("an assistant cannot be linked to the same course twice (DB-level uniqueness)", async () => {
    const teacherId = await insertUser({ role: "teacher" });
    const assistantId = await insertUser({ role: "assistant" });
    const now = new Date();
    const courseId = uid("course2");
    await db.insert(course).values({
      id: courseId, name: "مادة أخرى", code: "CS102",
      academicYear: "2", semester: "1", classSection: null, specialization: null,
      teacherId, status: "active", createdAt: now, updatedAt: now,
    });
    await db.insert(courseAssistant).values({ id: uid("ca1"), courseId, assistantId, createdAt: now });

    await assert.rejects(
      db.insert(courseAssistant).values({ id: uid("ca2"), courseId, assistantId, createdAt: now })
    );
  });
});

describe("protected final administrator", () => {
  test("cannot deactivate the last active admin", async () => {
    // This isolated test DB may already contain admins created by earlier
    // tests in this file — neutralize them first so exactly one is active.
    await db.update(user).set({ isActive: false }).where(eq(user.role, "admin"));
    const onlyAdmin = await insertUser({ role: "admin" });

    const result = await setManagedUserActive(actor, onlyAdmin, false);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 403);

    const [row] = await db.select().from(user).where(eq(user.id, onlyAdmin));
    assert.equal(row.isActive, true, "the last admin must remain active");
  });

  test("cannot delete the last active admin", async () => {
    await db.update(user).set({ isActive: false }).where(eq(user.role, "admin"));
    const onlyAdmin = await insertUser({ role: "admin" });

    const result = await deleteManagedUser(actor, onlyAdmin);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 403);
  });

  test("can deactivate an admin when another active admin still exists", async () => {
    await db.update(user).set({ isActive: false }).where(eq(user.role, "admin"));
    const adminA = await insertUser({ role: "admin" });
    const adminB = await insertUser({ role: "admin" });

    const result = await setManagedUserActive(actor, adminA, false);
    assert.equal(result.ok, true);

    const [rowA] = await db.select().from(user).where(eq(user.id, adminA));
    const [rowB] = await db.select().from(user).where(eq(user.id, adminB));
    assert.equal(rowA.isActive, false);
    assert.equal(rowB.isActive, true);
  });
});

process.on("exit", () => {
  try {
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
});
