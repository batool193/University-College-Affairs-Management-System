/**
 * Business logic for admin user management, kept separate from the Next.js
 * route handlers (which only resolve the session and translate these
 * results into HTTP responses). This is what actually gets tested — it
 * never touches `next/headers`, so it can be called directly from
 * scripts/tests without a live request context.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, like, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  announcement,
  assignment,
  assignmentSubmission,
  auditLog,
  course,
  courseAssistant,
  courseMaterial,
  courseReference,
  lecture,
  notification,
  request,
  scheduleEntry,
  user as userTable,
} from "@/lib/db/schema";
import {
  isAcademicYear,
  isClassSection,
  isSpecialization,
  requiresSpecialization,
  type AcademicYear,
  type ClassSection,
  type Specialization,
} from "@/lib/academic";

export type ServiceResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

export const MANAGED_ROLES = ["student", "teacher", "assistant", "supervisor"] as const;
export type ManagedRole = (typeof MANAGED_ROLES)[number];

export function isManagedRole(value: unknown): value is ManagedRole {
  return typeof value === "string" && (MANAGED_ROLES as readonly string[]).includes(value);
}

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

async function logAudit(
  actorId: string,
  action: string,
  target: { id: string; email?: string | null } | null,
  details: Record<string, unknown> = {}
) {
  await db.insert(auditLog).values({
    id: randomUUID(),
    actorId,
    action,
    targetUserId: target?.id ?? null,
    targetUserEmail: target?.email ?? null,
    details: JSON.stringify(details),
    createdAt: new Date(),
  });
}

async function countActiveAdmins(): Promise<number> {
  const rows = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(and(eq(userTable.role, "admin"), eq(userTable.isActive, true)));
  return rows.length;
}

// ─── List ──────────────────────────────────────────────────────────────────

export interface ListUsersFilters {
  search?: string | null;
  status?: "active" | "inactive" | null;
  academicYear?: string | null;
  specialization?: string | null;
  department?: string | null;
  page?: number;
  pageSize?: number;
}

export async function listUsersByRole(role: ManagedRole, filters: ListUsersFilters = {}) {
  const conditions = [eq(userTable.role, role)];

  const search = filters.search?.trim();
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        like(userTable.name, pattern),
        like(userTable.email, pattern),
        like(userTable.studentId, pattern)
      )!
    );
  }
  if (filters.status === "active") conditions.push(eq(userTable.isActive, true));
  if (filters.status === "inactive") conditions.push(eq(userTable.isActive, false));
  if (filters.academicYear && isAcademicYear(filters.academicYear)) {
    conditions.push(eq(userTable.academicYear, filters.academicYear));
  }
  if (filters.specialization && isSpecialization(filters.specialization)) {
    conditions.push(eq(userTable.specialization, filters.specialization));
  }
  if (filters.department?.trim()) {
    conditions.push(like(userTable.department, `%${filters.department.trim()}%`));
  }

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 10));

  // Filtering, sorting, and pagination all happen in SQL — the previous
  // version loaded every matching row and sliced the page out in JS, which
  // means the query cost (and memory) grew with the *total* matching row
  // count instead of just the page size.
  const [pageRows, totalRow] = await Promise.all([
    db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        role: userTable.role,
        department: userTable.department,
        academicYear: userTable.academicYear,
        classSection: userTable.classSection,
        specialization: userTable.specialization,
        studentId: userTable.studentId,
        isActive: userTable.isActive,
        createdAt: userTable.createdAt,
      })
      .from(userTable)
      .where(and(...conditions))
      .orderBy(desc(userTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(userTable).where(and(...conditions)),
  ]);

  return {
    users: pageRows.map((u) => ({ ...u, createdAt: serializeDate(u.createdAt) })),
    total: Number(totalRow[0]?.count ?? 0),
    page,
    pageSize,
  };
}

// ─── Detail ────────────────────────────────────────────────────────────────

export async function getUserDetail(id: string): Promise<ServiceResult<Record<string, unknown>>> {
  const [row] = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      role: userTable.role,
      department: userTable.department,
      academicYear: userTable.academicYear,
      classSection: userTable.classSection,
      specialization: userTable.specialization,
      studentId: userTable.studentId,
      isActive: userTable.isActive,
      createdAt: userTable.createdAt,
    })
    .from(userTable)
    .where(eq(userTable.id, id));

  if (!row) return { ok: false, status: 404, error: "المستخدم غير موجود" };

  let courses: { id: string; name: string; code: string | null }[] = [];
  if (row.role === "teacher") {
    courses = await db
      .select({ id: course.id, name: course.name, code: course.code })
      .from(course)
      .where(eq(course.teacherId, id));
  } else if (row.role === "assistant") {
    courses = await db
      .select({ id: course.id, name: course.name, code: course.code })
      .from(courseAssistant)
      .innerJoin(course, eq(courseAssistant.courseId, course.id))
      .where(eq(courseAssistant.assistantId, id));
  }

  return {
    ok: true,
    status: 200,
    data: {
      ...row,
      createdAt: serializeDate(row.createdAt),
      courses,
    },
  };
}

// ─── Create ────────────────────────────────────────────────────────────────

export interface CreateUserInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
  department?: unknown;
  academicYear?: unknown;
  specialization?: unknown;
  classSection?: unknown;
  studentId?: unknown;
}

export async function createManagedUser(
  actor: { id: string },
  input: CreateUserInput
): Promise<ServiceResult<{ id: string }>> {
  // The role is never trusted beyond this explicit allow-list check — a
  // client cannot smuggle "admin" (or anything else) through this path.
  if (!isManagedRole(input.role)) {
    return { ok: false, status: 400, error: "الدور غير صالح" };
  }
  const role = input.role;

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (!name || !email || !password) {
    return { ok: false, status: 400, error: "الحقول المطلوبة مفقودة" };
  }
  if (password.length < 8) {
    return { ok: false, status: 400, error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" };
  }

  let academicYear: AcademicYear | null = null;
  let specialization: Specialization | null = null;
  let classSection: ClassSection | null = null;
  let studentId: string | null = null;
  let department: string | null =
    typeof input.department === "string" && input.department.trim() ? input.department.trim() : null;

  if (role === "student") {
    department = null;
    studentId = typeof input.studentId === "string" ? input.studentId.trim() : "";
    const rawYear = typeof input.academicYear === "string" ? input.academicYear : "";
    const rawSection = typeof input.classSection === "string" ? input.classSection : "";
    const rawSpec = typeof input.specialization === "string" ? input.specialization : "";

    if (!studentId) return { ok: false, status: 400, error: "الرقم الجامعي مطلوب" };
    if (!isAcademicYear(rawYear)) return { ok: false, status: 400, error: "السنة الدراسية غير صالحة" };
    if (!isClassSection(rawSection)) return { ok: false, status: 400, error: "الشعبة غير صالحة" };
    if (requiresSpecialization(rawYear) && !isSpecialization(rawSpec)) {
      return { ok: false, status: 400, error: "التخصص مطلوب لهذه السنة الدراسية" };
    }

    academicYear = rawYear;
    classSection = rawSection;
    specialization = requiresSpecialization(rawYear) && isSpecialization(rawSpec) ? rawSpec : null;

    const [dupStudentId] = await db.select({ id: userTable.id }).from(userTable).where(eq(userTable.studentId, studentId));
    if (dupStudentId) return { ok: false, status: 409, error: "الرقم الجامعي مستخدم بالفعل" };
  } else if (role === "supervisor") {
    const rawYear = typeof input.academicYear === "string" ? input.academicYear : "";
    const rawSpec = typeof input.specialization === "string" ? input.specialization : "";
    if (!isAcademicYear(rawYear)) return { ok: false, status: 400, error: "السنة الدراسية مطلوبة للمشرف" };
    if (requiresSpecialization(rawYear) && !isSpecialization(rawSpec)) {
      return { ok: false, status: 400, error: "التخصص مطلوب لمشرف هذه السنة الدراسية" };
    }
    academicYear = rawYear;
    specialization = requiresSpecialization(rawYear) && isSpecialization(rawSpec) ? rawSpec : null;
  }

  const [dupEmail] = await db.select({ id: userTable.id }).from(userTable).where(eq(userTable.email, email));
  if (dupEmail) return { ok: false, status: 409, error: "البريد الإلكتروني مستخدم بالفعل" };

  let createdUserId: string;
  try {
    const result = await auth.api.signUpEmail({ body: { name, email, password } });
    const createdUser = (result as unknown as { user: { id: string } }).user;
    if (!createdUser?.id) return { ok: false, status: 500, error: "فشل إنشاء الحساب" };
    createdUserId = createdUser.id;
  } catch (e) {
    const msg = ((e as { message?: string })?.message ?? "").toLowerCase();
    if (msg.includes("email") || msg.includes("exist") || msg.includes("unique")) {
      return { ok: false, status: 409, error: "البريد الإلكتروني مستخدم بالفعل" };
    }
    return { ok: false, status: 500, error: "حدث خطأ أثناء إنشاء الحساب" };
  }

  const now = new Date();
  try {
    await db
      .update(userTable)
      .set({ role, department, academicYear, classSection, specialization, studentId, updatedAt: now })
      .where(eq(userTable.id, createdUserId));
  } catch {
    return {
      ok: false,
      status: 409,
      error:
        role === "supervisor"
          ? "يوجد بالفعل مشرف نشط لنفس السنة الدراسية والتخصص"
          : "الرقم الجامعي مستخدم بالفعل",
    };
  }

  await logAudit(actor.id, "create_user", { id: createdUserId, email }, { role });

  return { ok: true, status: 200, data: { id: createdUserId } };
}

// ─── Update ────────────────────────────────────────────────────────────────

export interface UpdateUserInput {
  name?: unknown;
  email?: unknown;
  department?: unknown;
  academicYear?: unknown;
  specialization?: unknown;
  classSection?: unknown;
  studentId?: unknown;
}

export async function updateManagedUser(
  actor: { id: string },
  id: string,
  input: UpdateUserInput
): Promise<ServiceResult<{ ok: true }>> {
  const [existing] = await db
    .select({ id: userTable.id, role: userTable.role, name: userTable.name })
    .from(userTable)
    .where(eq(userTable.id, id));
  if (!existing) return { ok: false, status: 404, error: "المستخدم غير موجود" };
  if (existing.role === "admin") return { ok: false, status: 403, error: "لا يمكن تعديل حساب المدير" };
  if (!isManagedRole(existing.role)) return { ok: false, status: 403, error: "لا يمكن تعديل هذا الحساب" };

  const name = typeof input.name === "string" && input.name.trim() ? input.name.trim() : existing.name;
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!email) return { ok: false, status: 400, error: "البريد الإلكتروني مطلوب" };

  const [dupEmail] = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(and(eq(userTable.email, email), ne(userTable.id, id)));
  if (dupEmail) return { ok: false, status: 409, error: "البريد الإلكتروني مستخدم بالفعل" };

  let academicYear: AcademicYear | null = null;
  let specialization: Specialization | null = null;
  let classSection: ClassSection | null = null;
  let studentId: string | null = null;
  let department: string | null =
    typeof input.department === "string" && input.department.trim() ? input.department.trim() : null;

  if (existing.role === "student") {
    department = null;
    studentId = typeof input.studentId === "string" ? input.studentId.trim() : "";
    const rawYear = typeof input.academicYear === "string" ? input.academicYear : "";
    const rawSection = typeof input.classSection === "string" ? input.classSection : "";
    const rawSpec = typeof input.specialization === "string" ? input.specialization : "";

    if (!studentId) return { ok: false, status: 400, error: "الرقم الجامعي مطلوب" };
    if (!isAcademicYear(rawYear)) return { ok: false, status: 400, error: "السنة الدراسية غير صالحة" };
    if (!isClassSection(rawSection)) return { ok: false, status: 400, error: "الشعبة غير صالحة" };
    if (requiresSpecialization(rawYear) && !isSpecialization(rawSpec)) {
      return { ok: false, status: 400, error: "التخصص مطلوب لهذه السنة الدراسية" };
    }
    academicYear = rawYear;
    classSection = rawSection;
    specialization = requiresSpecialization(rawYear) && isSpecialization(rawSpec) ? rawSpec : null;

    const [dupStudentId] = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(and(eq(userTable.studentId, studentId), ne(userTable.id, id)));
    if (dupStudentId) return { ok: false, status: 409, error: "الرقم الجامعي مستخدم بالفعل" };
  } else if (existing.role === "supervisor") {
    const rawYear = typeof input.academicYear === "string" ? input.academicYear : "";
    const rawSpec = typeof input.specialization === "string" ? input.specialization : "";
    if (!isAcademicYear(rawYear)) return { ok: false, status: 400, error: "السنة الدراسية مطلوبة للمشرف" };
    if (requiresSpecialization(rawYear) && !isSpecialization(rawSpec)) {
      return { ok: false, status: 400, error: "التخصص مطلوب لمشرف هذه السنة الدراسية" };
    }
    academicYear = rawYear;
    specialization = requiresSpecialization(rawYear) && isSpecialization(rawSpec) ? rawSpec : null;
  }

  const now = new Date();
  try {
    await db
      .update(userTable)
      .set({ name, email, department, academicYear, classSection, specialization, studentId, updatedAt: now })
      .where(eq(userTable.id, id));
  } catch {
    return {
      ok: false,
      status: 409,
      error:
        existing.role === "supervisor"
          ? "يوجد بالفعل مشرف نشط آخر لنفس السنة الدراسية والتخصص"
          : "البريد الإلكتروني أو الرقم الجامعي مستخدم بالفعل",
    };
  }

  await logAudit(actor.id, "update_user", { id, email }, {});

  return { ok: true, status: 200, data: { ok: true } };
}

// ─── Activate / deactivate ─────────────────────────────────────────────────

export async function setManagedUserActive(
  actor: { id: string },
  id: string,
  active: boolean
): Promise<ServiceResult<{ ok: true }>> {
  const [existing] = await db
    .select({ id: userTable.id, role: userTable.role, isActive: userTable.isActive, email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, id));
  if (!existing) return { ok: false, status: 404, error: "المستخدم غير موجود" };

  if (existing.role === "admin" && !active && existing.isActive) {
    const activeAdmins = await countActiveAdmins();
    if (activeAdmins <= 1) {
      return { ok: false, status: 403, error: "لا يمكن تعطيل آخر مدير نشط في النظام" };
    }
  }

  await db.update(userTable).set({ isActive: active, updatedAt: new Date() }).where(eq(userTable.id, id));
  await logAudit(actor.id, active ? "activate_user" : "deactivate_user", existing, {});

  return { ok: true, status: 200, data: { ok: true } };
}

// ─── Safe delete ────────────────────────────────────────────────────────────

const DEPENDENCY_LABELS_AR: Record<string, string> = {
  requests: "طلبات",
  submissions: "تسليمات/درجات",
  notifications: "إشعارات",
  courses: "مواد يُدرّسها",
  courseAssignments: "إسنادات مواد",
  announcements: "إعلانات",
  content: "محتوى مقررات (محاضرات/ملفات/مراجع/واجبات)",
  schedule: "حصص في الجدول",
};

async function getDependencyCounts(id: string, role: string) {
  const [
    requestsAsStudent,
    requestsAsSupervisor,
    submissions,
    notifications,
    coursesTaught,
    assistantLinks,
    announcementsAuthored,
    lectures,
    materials,
    references,
    assignments,
    scheduleEntries,
  ] = await Promise.all([
    db.select({ id: request.id }).from(request).where(eq(request.studentId, id)),
    db.select({ id: request.id }).from(request).where(eq(request.supervisorId, id)),
    db.select({ id: assignmentSubmission.id }).from(assignmentSubmission).where(eq(assignmentSubmission.studentId, id)),
    db.select({ id: notification.id }).from(notification).where(eq(notification.userId, id)),
    role === "teacher" ? db.select({ id: course.id }).from(course).where(eq(course.teacherId, id)) : Promise.resolve([]),
    role === "assistant"
      ? db.select({ id: courseAssistant.id }).from(courseAssistant).where(eq(courseAssistant.assistantId, id))
      : Promise.resolve([]),
    db.select({ id: announcement.id }).from(announcement).where(eq(announcement.authorId, id)),
    db.select({ id: lecture.id }).from(lecture).where(eq(lecture.createdBy, id)),
    db.select({ id: courseMaterial.id }).from(courseMaterial).where(eq(courseMaterial.createdBy, id)),
    db.select({ id: courseReference.id }).from(courseReference).where(eq(courseReference.createdBy, id)),
    db.select({ id: assignment.id }).from(assignment).where(eq(assignment.createdBy, id)),
    db
      .select({ id: scheduleEntry.id })
      .from(scheduleEntry)
      .where(or(eq(scheduleEntry.teacherId, id), eq(scheduleEntry.assistantId, id))),
  ]);

  return {
    requests: requestsAsStudent.length + requestsAsSupervisor.length,
    submissions: submissions.length,
    notifications: notifications.length,
    courses: coursesTaught.length,
    courseAssignments: assistantLinks.length,
    announcements: announcementsAuthored.length,
    content: lectures.length + materials.length + references.length + assignments.length,
    schedule: scheduleEntries.length,
  };
}

function describeDependencies(deps: Record<string, number>): string {
  return Object.entries(deps)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => `${DEPENDENCY_LABELS_AR[key] ?? key} (${count})`)
    .join("، ");
}

export async function deleteManagedUser(
  actor: { id: string },
  id: string
): Promise<ServiceResult<{ ok: true }>> {
  const [existing] = await db
    .select({ id: userTable.id, role: userTable.role, isActive: userTable.isActive, email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, id));
  if (!existing) return { ok: false, status: 404, error: "المستخدم غير موجود" };
  if (existing.role === "admin") {
    const activeAdmins = await countActiveAdmins();
    if (existing.isActive && activeAdmins <= 1) {
      return { ok: false, status: 403, error: "لا يمكن حذف آخر مدير نشط في النظام" };
    }
  }

  const deps = await getDependencyCounts(id, existing.role);
  const totalDeps = Object.values(deps).reduce((a, b) => a + b, 0);
  if (totalDeps > 0) {
    return {
      ok: false,
      status: 409,
      error: `لا يمكن حذف هذا الحساب نهائياً لوجود بيانات مرتبطة به: ${describeDependencies(deps)}. يُفضّل تعطيل الحساب بدلاً من ذلك.`,
    };
  }

  await db.delete(userTable).where(eq(userTable.id, id));
  await logAudit(actor.id, "delete_user", existing, { role: existing.role });

  return { ok: true, status: 200, data: { ok: true } };
}

// ─── Reset password ─────────────────────────────────────────────────────────

export async function resetManagedUserPassword(
  actor: { id: string },
  id: string
): Promise<ServiceResult<{ ok: true }>> {
  const [existing] = await db
    .select({ id: userTable.id, email: userTable.email, role: userTable.role })
    .from(userTable)
    .where(eq(userTable.id, id));
  if (!existing) return { ok: false, status: 404, error: "المستخدم غير موجود" };
  if (existing.role === "admin") return { ok: false, status: 403, error: "لا يمكن تنفيذ هذا الإجراء لحساب المدير" };

  try {
    await auth.api.requestPasswordReset({
      body: { email: existing.email, redirectTo: "/auth/student/reset-password" },
    });
  } catch {
    return { ok: false, status: 500, error: "تعذر إرسال رابط إعادة تعيين كلمة المرور" };
  }

  await logAudit(actor.id, "reset_password", existing, {});

  return { ok: true, status: 200, data: { ok: true } };
}
