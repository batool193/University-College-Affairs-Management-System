import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  isAcademicYear,
  isClassSection,
  isSpecialization,
  requiresSpecialization,
} from "@/lib/academic";
import { validateStudentId } from "@/lib/validation";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RegisterBody = {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  studentId?: unknown;
  academicYear?: unknown;
  classSection?: unknown;
  specialization?: unknown;
};

export async function POST(req: Request) {
  let body: RegisterBody;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const studentId = typeof body.studentId === "string" ? body.studentId.trim() : "";
  const academicYear = typeof body.academicYear === "string" ? body.academicYear : "";
  const classSection = typeof body.classSection === "string" ? body.classSection : "";
  const specialization = typeof body.specialization === "string" ? body.specialization : "";

  // ─── Server-side validation (never trust the client) ────────────────────

  if (!name) {
    return Response.json({ error: "الاسم الكامل مطلوب" }, { status: 400 });
  }
  if (!email || !EMAIL_RE.test(email)) {
    return Response.json({ error: "البريد الإلكتروني غير صالح" }, { status: 400 });
  }
  if (!password || password.length < 8) {
    return Response.json({ error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" }, { status: 400 });
  }
  const studentIdError = validateStudentId(studentId);
  if (studentIdError) {
    return Response.json({ error: studentIdError }, { status: 400 });
  }
  if (!isAcademicYear(academicYear)) {
    return Response.json({ error: "السنة الدراسية غير صالحة" }, { status: 400 });
  }
  if (!isClassSection(classSection)) {
    return Response.json({ error: "الشعبة غير صالحة" }, { status: 400 });
  }
  const specializationRequired = requiresSpecialization(academicYear);
  if (specializationRequired && !isSpecialization(specialization)) {
    return Response.json({ error: "التخصص مطلوب لهذه السنة الدراسية" }, { status: 400 });
  }
  if (specialization && !isSpecialization(specialization)) {
    return Response.json({ error: "التخصص غير صالح" }, { status: 400 });
  }

  // ─── Duplicate checks (before creating anything) ───────────────────────

  const [existingByEmail] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email));
  if (existingByEmail) {
    return Response.json({ error: "البريد الإلكتروني مستخدم بالفعل" }, { status: 409 });
  }

  const [existingByStudentId] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.studentId, studentId));
  if (existingByStudentId) {
    return Response.json({ error: "الرقم الجامعي مستخدم بالفعل" }, { status: 409 });
  }

  // ─── Create the account ─────────────────────────────────────────────────
  // role is never read from the client body at all, so public registration
  // can never create anything but a student account (defense in depth: the
  // `role` additionalField is also `input: false` with defaultValue
  // "student", and databaseHooks in lib/auth.ts re-validate academic fields
  // even if this route is bypassed).
  //
  // studentId/academicYear/classSection/specialization are passed directly
  // into signUpEmail (not patched afterward with a raw db.update) because
  // the session cookie has a 5-minute cookieCache (lib/auth.ts) that
  // snapshots the user row at creation time. Patching the row after
  // signUpEmail already issued its Set-Cookie would leave that cache stale:
  // every request in the next 5 minutes — e.g. submitting a request right
  // after registering — would read academicYear/classSection/studentId as
  // empty from the session even though the database row is correct.

  const finalSpecialization = specializationRequired && isSpecialization(specialization) ? specialization : null;

  let signUpResponse: Response;
  try {
    signUpResponse = await auth.api.signUpEmail({
      body: {
        name,
        email,
        password,
        studentId,
        academicYear,
        classSection,
        ...(finalSpecialization ? { specialization: finalSpecialization } : {}),
      },
      asResponse: true,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (message.toLowerCase().includes("already exists") || message.toLowerCase().includes("unique")) {
      return Response.json({ error: "البريد الإلكتروني أو الرقم الجامعي مستخدم بالفعل" }, { status: 409 });
    }
    return Response.json({ error: "حدث خطأ أثناء إنشاء الحساب" }, { status: 500 });
  }

  if (!signUpResponse.ok) {
    let message = "حدث خطأ أثناء إنشاء الحساب";
    try {
      const errBody = (await signUpResponse.clone().json()) as { message?: string };
      if (errBody?.message) message = errBody.message;
    } catch {}
    return Response.json({ error: message }, { status: signUpResponse.status });
  }

  const created = (await signUpResponse.clone().json()) as { user?: { id?: string } };
  const createdUserId = created.user?.id;
  if (!createdUserId) {
    return Response.json({ error: "فشل إنشاء الحساب" }, { status: 500 });
  }

  // Forward Set-Cookie so the browser is signed in immediately, same as the
  // native Better Auth sign-up flow this replaces.
  const headers = new Headers(signUpResponse.headers);
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify({ ok: true, id: createdUserId }), {
    status: 200,
    headers,
  });
}
