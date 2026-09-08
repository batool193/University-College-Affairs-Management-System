import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = mkdtempSync(join(tmpdir(), "requests-test-"));
const dbPath = join(tmpDir, "test.db");

process.env.DATABASE_URL = dbPath;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.EMAIL_PROVIDER = "console";

execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], {
  env: { ...process.env },
});

const { db } = await import("@/lib/db");
const { user, request, notification } = await import("@/lib/db/schema");
const { eq, and, isNull } = await import("drizzle-orm");
const {
  createStudentRequest,
  updateRequestStatus,
  getRequestForSupervisor,
} = await import("@/lib/requests-service");

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}-${seq}-${randomUUID().slice(0, 8)}`;
}

async function insertUser(overrides: Partial<{
  role: "student" | "supervisor";
  academicYear: string | null;
  classSection: string | null;
  specialization: string | null;
  isActive: boolean;
  studentId: string | null;
}>) {
  const id = uid("u");
  const now = new Date();

  // Each test picks its own (academicYear, specialization) scope, but the
  // DB-level uniqueness constraint spans the whole shared test database —
  // free up the slot first so unrelated tests can't collide on it.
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
    email: `${id}@example.com`,
    emailVerified: true,
    role: overrides.role ?? "student",
    isActive: overrides.isActive ?? true,
    studentId: overrides.studentId ?? null,
    academicYear: overrides.academicYear ?? null,
    classSection: overrides.classSection ?? null,
    specialization: overrides.specialization ?? null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

describe("student request routing", () => {
  test("a third-year student's request reaches the third-year supervisor", async () => {
    const supervisorYear3 = await insertUser({ role: "supervisor", academicYear: "3", specialization: "software" });
    const studentYear3 = await insertUser({ role: "student", academicYear: "3", classSection: "A", specialization: "software" });

    const result = await createStudentRequest(
      { id: studentYear3, academicYear: "3", classSection: "A", specialization: "software" },
      { type: "general-request", fields: { fatherName: "أب الطالب", description: "طلب تجريبي" } }
    );

    assert.equal(result.ok, true);
    if (!result.ok) return;
    const [row] = await db.select().from(request).where(eq(request.id, result.data.id));
    assert.equal(row.supervisorId, supervisorYear3);
  });

  test("the request does not reach a supervisor from a different year", async () => {
    const supervisorYear2 = await insertUser({ role: "supervisor", academicYear: "2" });
    const supervisorYear4 = await insertUser({ role: "supervisor", academicYear: "4", specialization: "networks" });
    const studentYear2 = await insertUser({ role: "student", academicYear: "2", classSection: "B" });

    const result = await createStudentRequest(
      { id: studentYear2, academicYear: "2", classSection: "B", specialization: null },
      { type: "general-request", fields: { fatherName: "أب", description: "وصف" } }
    );

    assert.equal(result.ok, true);
    if (!result.ok) return;
    const [row] = await db.select().from(request).where(eq(request.id, result.data.id));
    assert.equal(row.supervisorId, supervisorYear2);
    assert.notEqual(row.supervisorId, supervisorYear4);
  });

  test("specialization-specific routing: same year, different specialization goes to different supervisors", async () => {
    const softwareSupervisor = await insertUser({ role: "supervisor", academicYear: "4", specialization: "software" });
    const networksSupervisor = await insertUser({ role: "supervisor", academicYear: "4", specialization: "networks" });
    const softwareStudent = await insertUser({ role: "student", academicYear: "4", classSection: "A", specialization: "software" });
    const networksStudent = await insertUser({ role: "student", academicYear: "4", classSection: "A", specialization: "networks" });

    const softwareResult = await createStudentRequest(
      { id: softwareStudent, academicYear: "4", classSection: "A", specialization: "software" },
      { type: "appeal", fields: { courseName: "مادة 1", reason: "سبب" } }
    );
    const networksResult = await createStudentRequest(
      { id: networksStudent, academicYear: "4", classSection: "A", specialization: "networks" },
      { type: "appeal", fields: { courseName: "مادة 2", reason: "سبب" } }
    );

    assert.equal(softwareResult.ok, true);
    assert.equal(networksResult.ok, true);
    if (!softwareResult.ok || !networksResult.ok) return;

    const [softwareRow] = await db.select().from(request).where(eq(request.id, softwareResult.data.id));
    const [networksRow] = await db.select().from(request).where(eq(request.id, networksResult.data.id));
    assert.equal(softwareRow.supervisorId, softwareSupervisor);
    assert.equal(networksRow.supervisorId, networksSupervisor);
    assert.notEqual(softwareRow.supervisorId, networksRow.supervisorId);
  });

  test("no active supervisor configured for a scope: request is rejected, not orphaned", async () => {
    // Year "1" has no supervisor seeded in this isolated test DB.
    const lonelyStudent = await insertUser({ role: "student", academicYear: "1", classSection: "C" });

    const result = await createStudentRequest(
      { id: lonelyStudent, academicYear: "1", classSection: "C", specialization: null },
      { type: "general-request", fields: { fatherName: "أب", description: "وصف" } }
    );

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.status, 409);
    assert.match(result.error, /مشرف/);

    const rows = await db.select().from(request).where(eq(request.studentId, lonelyStudent));
    assert.equal(rows.length, 0, "no orphan request row should have been created");
  });

  test("a student cannot spoof their academic year, student ID, or supervisor via request body fields", async () => {
    const realSupervisor = await insertUser({ role: "supervisor", academicYear: "2" });
    const otherSupervisor = await insertUser({ role: "supervisor", academicYear: "4", specialization: "software" });
    const student = await insertUser({ role: "student", academicYear: "2", classSection: "A", studentId: "REAL-ID" });

    const result = await createStudentRequest(
      { id: student, academicYear: "2", classSection: "A", specialization: null },
      {
        type: "general-request",
        fields: {
          fatherName: "أب",
          description: "وصف",
          // None of these keys are declared fields for "general-request" —
          // they must be silently dropped, never trusted.
          academicYear: "4",
          specialization: "software",
          studentId: "SPOOFED-ID",
          supervisorId: otherSupervisor,
          role: "admin",
        },
      }
    );

    assert.equal(result.ok, true);
    if (!result.ok) return;

    const [row] = await db.select().from(request).where(eq(request.id, result.data.id));
    assert.equal(row.studentId, student);
    assert.equal(row.supervisorId, realSupervisor, "must route by the session's real scope, not body.fields");
    assert.notEqual(row.supervisorId, otherSupervisor);
    assert.equal(row.academicYear, "2", "snapshot must reflect the real session scope, not spoofed input");
    assert.equal(row.specialization, null);

    const fields = JSON.parse(row.fieldsJson);
    assert.equal(fields.academicYear, undefined);
    assert.equal(fields.studentId, undefined);
    assert.equal(fields.supervisorId, undefined);
    assert.equal(fields.role, undefined);
  });
});

describe("supervisor request authorization", () => {
  test("a supervisor cannot view or update another supervisor's request", async () => {
    const supervisorA = await insertUser({ role: "supervisor", academicYear: "2" });
    const supervisorB = await insertUser({ role: "supervisor", academicYear: "3", specialization: "networks" });
    const student = await insertUser({ role: "student", academicYear: "2", classSection: "A" });

    const created = await createStudentRequest(
      { id: student, academicYear: "2", classSection: "A", specialization: null },
      { type: "general-request", fields: { fatherName: "أب", description: "وصف" } }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const viewAttempt = await getRequestForSupervisor(created.data.id, supervisorB);
    assert.equal(viewAttempt.ok, false);
    if (!viewAttempt.ok) assert.equal(viewAttempt.status, 404);

    const updateAttempt = await updateRequestStatus({
      requestId: created.data.id,
      supervisorId: supervisorB,
      status: "approved",
      note: "محاولة غير مصرح بها",
    });
    assert.equal(updateAttempt.ok, false);
    if (!updateAttempt.ok) assert.equal(updateAttempt.status, 404);

    const [row] = await db.select().from(request).where(eq(request.id, created.data.id));
    assert.equal(row.status, "new", "status must be untouched by the wrong supervisor's attempt");
    assert.equal(row.supervisorId, supervisorA);

    // The rightful supervisor can still view/act on it.
    const rightfulView = await getRequestForSupervisor(created.data.id, supervisorA);
    assert.equal(rightfulView.ok, true);
  });
});

describe("status-change notifications", () => {
  test("the student receives a notification when their request's status changes", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "2" });
    const student = await insertUser({ role: "student", academicYear: "2", classSection: "A" });

    const created = await createStudentRequest(
      { id: student, academicYear: "2", classSection: "A", specialization: null },
      { type: "general-request", fields: { fatherName: "أب", description: "وصف" } }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const update = await updateRequestStatus({
      requestId: created.data.id,
      supervisorId: supervisor,
      status: "approved",
      note: "تمت الموافقة",
    });
    assert.equal(update.ok, true);
    if (update.ok) assert.equal(update.data.notified, true);

    const notifications = await db
      .select()
      .from(notification)
      .where(and(eq(notification.userId, student), eq(notification.relatedId, created.data.id)));
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].type, "request_update");
    assert.match(notifications[0].message, /تمت الموافقة/);
  });

  test("resaving the same status does not create a duplicate notification", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "2" });
    const student = await insertUser({ role: "student", academicYear: "2", classSection: "A" });

    const created = await createStudentRequest(
      { id: student, academicYear: "2", classSection: "A", specialization: null },
      { type: "general-request", fields: { fatherName: "أب", description: "وصف" } }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const first = await updateRequestStatus({
      requestId: created.data.id, supervisorId: supervisor, status: "in_progress", note: "قيد المراجعة",
    });
    assert.equal(first.ok, true);
    if (first.ok) assert.equal(first.data.notified, true);

    const second = await updateRequestStatus({
      requestId: created.data.id, supervisorId: supervisor, status: "in_progress", note: "قيد المراجعة، تحديث ثانوي",
    });
    assert.equal(second.ok, true);
    if (second.ok) assert.equal(second.data.notified, false, "same status must not re-notify");

    const notifications = await db
      .select()
      .from(notification)
      .where(and(eq(notification.userId, student), eq(notification.relatedId, created.data.id)));
    assert.equal(notifications.length, 1);
  });

  test("rejecting a request without a note is rejected by validation", async () => {
    const supervisor = await insertUser({ role: "supervisor", academicYear: "2" });
    const student = await insertUser({ role: "student", academicYear: "2", classSection: "A" });

    const created = await createStudentRequest(
      { id: student, academicYear: "2", classSection: "A", specialization: null },
      { type: "general-request", fields: { fatherName: "أب", description: "وصف" } }
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const result = await updateRequestStatus({
      requestId: created.data.id, supervisorId: supervisor, status: "rejected", note: "",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 400);
  });
});

process.on("exit", () => {
  try {
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
});
