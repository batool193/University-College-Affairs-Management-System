import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = mkdtempSync(join(tmpdir(), "auth-test-"));
const dbPath = join(tmpDir, "test.db");

process.env.DATABASE_URL = dbPath;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.EMAIL_PROVIDER = "console";

execFileSync(process.execPath, [join(rootDir, "scripts/setup-db.mjs")], {
  env: { ...process.env },
});

const { POST: registerPOST } = await import("@/app/api/auth/student/register/route");
const { auth } = await import("@/lib/auth");
const { db } = await import("@/lib/db");
const { user, verification } = await import("@/lib/db/schema");
const { eq } = await import("drizzle-orm");

function registerRequest(body: Record<string, unknown>) {
  return registerPOST(
    new Request("http://localhost/api/auth/student/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );
}

function validStudent(overrides: Record<string, unknown> = {}) {
  const unique = randomUUID().slice(0, 8);
  return {
    name: "طالب تجريبي",
    email: `student-${unique}@example.com`,
    password: "Test@1234",
    studentId: `STU-${unique}`,
    academicYear: "1",
    classSection: "A",
    specialization: "",
    ...overrides,
  };
}

async function findUserById(id: string) {
  const [row] = await db.select().from(user).where(eq(user.id, id));
  return row;
}

async function latestResetToken(userId: string) {
  const rows = await db.select().from(verification);
  const matches = rows
    .filter((r) => r.identifier.startsWith("reset-password:") && r.value === userId)
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  assert.ok(matches.length > 0, "expected a reset-password verification row to exist");
  const row = matches[0];
  return { token: row.identifier.slice("reset-password:".length), row };
}

describe("student registration", () => {
  test("successful registration creates a student account with the submitted academic fields", async () => {
    const body = validStudent();
    const res = await registerRequest(body);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.id);

    const row = await findUserById(data.id);
    assert.equal(row.role, "student");
    assert.equal(row.email, body.email);
    assert.equal(row.studentId, body.studentId);
    assert.equal(row.academicYear, "1");
    assert.equal(row.classSection, "A");
    assert.equal(row.isActive, true);
  });

  test("duplicate studentId is rejected with a clear Arabic error", async () => {
    const first = validStudent();
    const firstRes = await registerRequest(first);
    assert.equal(firstRes.status, 200);

    const second = validStudent({ studentId: first.studentId });
    const res = await registerRequest(second);
    assert.equal(res.status, 409);
    const data = await res.json();
    assert.match(data.error, /الرقم الجامعي/);
  });

  test("duplicate email is rejected with a clear Arabic error", async () => {
    const first = validStudent();
    const firstRes = await registerRequest(first);
    assert.equal(firstRes.status, 200);

    const second = validStudent({ email: first.email });
    const res = await registerRequest(second);
    assert.equal(res.status, 409);
    const data = await res.json();
    assert.match(data.error, /البريد الإلكتروني/);
  });

  test("specialization is required from year 3 onward and rejected when missing", async () => {
    const res = await registerRequest(validStudent({ academicYear: "3", specialization: "" }));
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.error, /التخصص/);
  });

  test("specialization is accepted and stored for year 3+ when provided", async () => {
    const res = await registerRequest(validStudent({ academicYear: "3", specialization: "networks" }));
    assert.equal(res.status, 200);
    const data = await res.json();
    const row = await findUserById(data.id);
    assert.equal(row.specialization, "networks");
  });

  test("specialization is not required for year 1-2 and is ignored if sent anyway", async () => {
    const res = await registerRequest(validStudent({ academicYear: "2", specialization: "software" }));
    assert.equal(res.status, 200);
    const data = await res.json();
    const row = await findUserById(data.id);
    // Not required for year 2 → normalized to null regardless of client input.
    assert.equal(row.specialization, null);
  });

  test("forbidden role injection is ignored — account is always created as student", async () => {
    const res = await registerRequest({ ...validStudent(), role: "admin" });
    assert.equal(res.status, 200);
    const data = await res.json();
    const row = await findUserById(data.id);
    assert.equal(row.role, "student");
  });

  test("invalid academic year is rejected", async () => {
    const res = await registerRequest(validStudent({ academicYear: "9" }));
    assert.equal(res.status, 400);
  });

  test("missing studentId is rejected", async () => {
    const res = await registerRequest(validStudent({ studentId: "" }));
    assert.equal(res.status, 400);
  });
});

describe("password reset", () => {
  async function registerAndGetUser() {
    const body = validStudent();
    const res = await registerRequest(body);
    assert.equal(res.status, 200);
    const data = await res.json();
    return { ...body, id: data.id as string };
  }

  test("request-password-reset always returns a neutral response, even for an unknown email", async () => {
    const result = await auth.api.requestPasswordReset({
      body: { email: "no-such-user@example.com" },
    });
    assert.equal(result.status, true);
  });

  test("invalid token is rejected", async () => {
    await assert.rejects(() =>
      auth.api.resetPassword({
        body: { newPassword: "NewPass@1234", token: "totally-bogus-token" },
      })
    );
  });

  test("expired token is rejected", async () => {
    const u = await registerAndGetUser();
    await auth.api.requestPasswordReset({ body: { email: u.email } });
    const { token, row } = await latestResetToken(u.id);

    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(verification.id, row.id));

    await assert.rejects(() =>
      auth.api.resetPassword({ body: { newPassword: "NewPass@1234", token } })
    );
  });

  test("successful password reset allows sign-in with the new password and invalidates the old one", async () => {
    const u = await registerAndGetUser();
    await auth.api.requestPasswordReset({ body: { email: u.email } });
    const { token } = await latestResetToken(u.id);

    const result = await auth.api.resetPassword({
      body: { newPassword: "NewPass@1234", token },
    });
    assert.equal(result.status, true);

    await assert.rejects(() =>
      auth.api.signInEmail({ body: { email: u.email, password: u.password } })
    );

    const signIn = await auth.api.signInEmail({
      body: { email: u.email, password: "NewPass@1234" },
    });
    assert.ok(signIn.user);
  });

  test("a used reset token cannot be reused (single-use)", async () => {
    const u = await registerAndGetUser();
    await auth.api.requestPasswordReset({ body: { email: u.email } });
    const { token } = await latestResetToken(u.id);

    const first = await auth.api.resetPassword({
      body: { newPassword: "FirstNew@1234", token },
    });
    assert.equal(first.status, true);

    await assert.rejects(() =>
      auth.api.resetPassword({ body: { newPassword: "SecondNew@1234", token } })
    );
  });
});

process.on("exit", () => {
  try {
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
});
