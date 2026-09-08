/**
 * Business logic for the student-request workflow, kept separate from the
 * Next.js route handlers (which only resolve the session and translate
 * these results into HTTP responses). This is what actually gets tested —
 * it never touches `next/headers`, so it can be called directly from
 * scripts/tests without a live request context.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { notification, request, requestStatusHistory, user as userTable } from "@/lib/db/schema";
import {
  isAcademicYear,
  isClassSection,
  isSpecialization,
  requiresSpecialization,
  type AcademicYear,
  type Specialization,
} from "@/lib/academic";
import {
  getRequestTypeConfig,
  getRequestTypeLabel,
  isRequestStatus,
  isRequestType,
  REQUEST_STATUS_LABELS_AR,
  type RequestStatus,
} from "@/lib/requests";

export type ServiceResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

interface StudentIdentity {
  id: string;
  academicYear: string | null | undefined;
  classSection: string | null | undefined;
  specialization: string | null | undefined;
}

/**
 * The routing rule: a request must go to the one active supervisor whose
 * academicYear (and specialization, where the year requires one) exactly
 * matches the student's own scope. No arbitrary fallback supervisor is ever
 * chosen — an unmatched scope is a configuration error to fix, not
 * something to paper over.
 */
export async function resolveSupervisorForScope(
  academicYear: AcademicYear,
  specialization: Specialization | null | undefined
): Promise<{ ok: true; supervisorId: string } | { ok: false; reason: "no-supervisor" }> {
  const conditions = [
    eq(userTable.role, "supervisor"),
    eq(userTable.isActive, true),
    eq(userTable.academicYear, academicYear),
  ];

  if (requiresSpecialization(academicYear) && isSpecialization(specialization)) {
    conditions.push(eq(userTable.specialization, specialization));
  } else {
    conditions.push(isNull(userTable.specialization));
  }

  const matches = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(and(...conditions))
    .orderBy(userTable.createdAt);

  if (matches.length === 0) {
    return { ok: false, reason: "no-supervisor" };
  }
  if (matches.length > 1) {
    // The unique index (see scripts/setup-db.mjs) should make this
    // unreachable — if it ever fires, the DB constraint was bypassed
    // (e.g. an older DB that hasn't run the migration yet).
    console.error(
      `[requests] Data integrity violation: ${matches.length} active supervisors found for academicYear=${academicYear} specialization=${specialization ?? "none"}. Using the earliest-created one; run scripts/migrate-request-routing.mjs.`
    );
  }
  return { ok: true, supervisorId: matches[0].id };
}

export async function createStudentRequest(
  student: StudentIdentity,
  body: { type?: unknown; fields?: unknown }
): Promise<ServiceResult<{ id: string }>> {
  const type = typeof body.type === "string" ? body.type : "";
  if (!isRequestType(type)) {
    return { ok: false, status: 400, error: "نوع الطلب غير صالح" };
  }
  const config = getRequestTypeConfig(type)!;

  const rawFields =
    body.fields && typeof body.fields === "object" && !Array.isArray(body.fields)
      ? (body.fields as Record<string, unknown>)
      : {};

  // Only the type's declared fields are ever persisted — this also means a
  // student cannot smuggle studentName/studentId/currentYear/supervisorId
  // (or anything else) into fieldsJson; those never appear in any type's
  // field list because they're derived from the session below instead.
  const safeFields: Record<string, string> = {};
  for (const field of config.fields) {
    const raw = rawFields[field.key];
    const value = typeof raw === "string" ? raw.trim() : "";
    if (field.required && !value) {
      return { ok: false, status: 400, error: `الحقل "${field.label}" مطلوب` };
    }
    if (value) safeFields[field.key] = value;
  }

  const academicYear = student.academicYear;
  const specialization = student.specialization;

  if (!isAcademicYear(academicYear)) {
    console.error(`[requests] Student ${student.id} has no valid academicYear set — cannot route request`);
    return {
      ok: false,
      status: 409,
      error: "لم يتم تحديد سنتك الدراسية في حسابك، يرجى التواصل مع إدارة الكلية قبل تقديم الطلب",
    };
  }
  const needsSpecialization = requiresSpecialization(academicYear);
  if (needsSpecialization && !isSpecialization(specialization)) {
    console.error(`[requests] Student ${student.id} (year ${academicYear}) has no specialization set — cannot route request`);
    return {
      ok: false,
      status: 409,
      error: "لم يتم تحديد تخصصك في حسابك، يرجى التواصل مع إدارة الكلية قبل تقديم الطلب",
    };
  }
  const finalSpecialization = needsSpecialization && isSpecialization(specialization) ? specialization : null;

  const scope = await resolveSupervisorForScope(academicYear, finalSpecialization);
  if (!scope.ok) {
    console.error(
      `[requests] No active supervisor configured for academicYear=${academicYear} specialization=${finalSpecialization ?? "none"} — request from student ${student.id} was rejected, not created as an orphan`
    );
    return {
      ok: false,
      status: 409,
      error: "لا يوجد مشرف مخصص لسنتك الدراسية حالياً، يرجى التواصل مع إدارة الكلية",
    };
  }

  const now = new Date();
  const id = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(request).values({
      id,
      studentId: student.id,
      supervisorId: scope.supervisorId,
      category: config.category,
      type,
      fieldsJson: JSON.stringify(safeFields),
      status: "new",
      responseMessage: null,
      academicYear,
      classSection: isClassSection(student.classSection) ? student.classSection : null,
      specialization: finalSpecialization,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(requestStatusHistory).values({
      id: randomUUID(),
      requestId: id,
      status: "new",
      note: null,
      changedBy: student.id,
      createdAt: now,
    });
  });

  return { ok: true, status: 200, data: { id } };
}

export async function listRequestsForStudent(studentId: string) {
  const rows = await db
    .select()
    .from(request)
    .where(eq(request.studentId, studentId))
    .orderBy(desc(request.createdAt));

  return rows.map((r) => ({
    ...r,
    typeLabel: getRequestTypeLabel(r.type),
    createdAt: serializeDate(r.createdAt),
    updatedAt: serializeDate(r.updatedAt),
  }));
}

async function getHistory(requestId: string) {
  const rows = await db
    .select({
      id: requestStatusHistory.id,
      status: requestStatusHistory.status,
      note: requestStatusHistory.note,
      createdAt: requestStatusHistory.createdAt,
      changedByName: userTable.name,
    })
    .from(requestStatusHistory)
    .leftJoin(userTable, eq(requestStatusHistory.changedBy, userTable.id))
    .where(eq(requestStatusHistory.requestId, requestId))
    .orderBy(requestStatusHistory.createdAt);

  return rows.map((h) => ({ ...h, createdAt: serializeDate(h.createdAt) }));
}

export async function getRequestForStudent(requestId: string, studentId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const [row] = await db
    .select({
      id: request.id,
      type: request.type,
      category: request.category,
      status: request.status,
      fieldsJson: request.fieldsJson,
      responseMessage: request.responseMessage,
      academicYear: request.academicYear,
      classSection: request.classSection,
      specialization: request.specialization,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      supervisorName: userTable.name,
    })
    .from(request)
    .leftJoin(userTable, eq(request.supervisorId, userTable.id))
    .where(and(eq(request.id, requestId), eq(request.studentId, studentId)));

  if (!row) return { ok: false, status: 404, error: "الطلب غير موجود" };

  let fields: Record<string, unknown> = {};
  try {
    fields = JSON.parse(row.fieldsJson);
  } catch {}

  const history = await getHistory(requestId);

  return {
    ok: true,
    status: 200,
    data: {
      ...row,
      fields,
      typeLabel: getRequestTypeLabel(row.type),
      createdAt: serializeDate(row.createdAt),
      updatedAt: serializeDate(row.updatedAt),
      history,
    },
  };
}

export interface SupervisorRequestFilters {
  status?: string | null;
  type?: string | null;
  from?: string | null;
  to?: string | null;
}

export async function listRequestsForSupervisor(supervisorId: string, filters: SupervisorRequestFilters = {}) {
  const conditions = [eq(request.supervisorId, supervisorId)];
  if (filters.status && isRequestStatus(filters.status)) {
    conditions.push(eq(request.status, filters.status));
  }
  if (filters.type && isRequestType(filters.type)) {
    conditions.push(eq(request.type, filters.type));
  }

  const rows = await db
    .select({
      id: request.id,
      type: request.type,
      category: request.category,
      status: request.status,
      createdAt: request.createdAt,
      studentId: request.studentId,
      studentName: userTable.name,
    })
    .from(request)
    .leftJoin(userTable, eq(request.studentId, userTable.id))
    .where(and(...conditions))
    .orderBy(desc(request.createdAt));

  const fromMs = filters.from ? Date.parse(filters.from) : null;
  const toMs = filters.to ? Date.parse(filters.to) : null;

  const filtered = rows.filter((r) => {
    const createdMs = r.createdAt instanceof Date ? r.createdAt.getTime() : Number(r.createdAt) * 1000;
    if (fromMs && !Number.isNaN(fromMs) && createdMs < fromMs) return false;
    if (toMs && !Number.isNaN(toMs) && createdMs > toMs + 24 * 60 * 60 * 1000 - 1) return false;
    return true;
  });

  return filtered.map((r) => ({
    ...r,
    typeLabel: getRequestTypeLabel(r.type),
    createdAt: serializeDate(r.createdAt),
  }));
}

export async function getRequestForSupervisor(requestId: string, supervisorId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const [row] = await db
    .select({
      id: request.id,
      type: request.type,
      category: request.category,
      status: request.status,
      fieldsJson: request.fieldsJson,
      responseMessage: request.responseMessage,
      academicYear: request.academicYear,
      classSection: request.classSection,
      specialization: request.specialization,
      createdAt: request.createdAt,
      studentId: request.studentId,
      studentName: userTable.name,
      studentEmail: userTable.email,
      studentIdNumber: userTable.studentId,
    })
    .from(request)
    .leftJoin(userTable, eq(request.studentId, userTable.id))
    .where(and(eq(request.id, requestId), eq(request.supervisorId, supervisorId)));

  if (!row) return { ok: false, status: 404, error: "الطلب غير موجود" };

  let fields: Record<string, unknown> = {};
  try {
    fields = JSON.parse(row.fieldsJson);
  } catch {}

  const history = await getHistory(requestId);

  return {
    ok: true,
    status: 200,
    data: {
      ...row,
      fields,
      typeLabel: getRequestTypeLabel(row.type),
      createdAt: serializeDate(row.createdAt),
      history,
    },
  };
}

export async function updateRequestStatus(params: {
  requestId: string;
  supervisorId: string;
  status: string;
  note?: string | null;
}): Promise<ServiceResult<{ notified: boolean }>> {
  const { requestId, supervisorId, status, note } = params;

  if (!isRequestStatus(status) || status === "new") {
    return { ok: false, status: 400, error: "حالة غير صالحة" };
  }
  const trimmedNote = typeof note === "string" ? note.trim() : "";
  if (status === "rejected" && !trimmedNote) {
    return { ok: false, status: 400, error: "يجب إدخال سبب الرفض" };
  }

  const [existing] = await db
    .select({ id: request.id, studentId: request.studentId, status: request.status, type: request.type })
    .from(request)
    .where(and(eq(request.id, requestId), eq(request.supervisorId, supervisorId)));

  if (!existing) return { ok: false, status: 404, error: "الطلب غير موجود" };

  const statusChanged = existing.status !== status;
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(request)
      .set({ status, responseMessage: trimmedNote || null, updatedAt: now })
      .where(eq(request.id, requestId));

    await tx.insert(requestStatusHistory).values({
      id: randomUUID(),
      requestId,
      status,
      note: trimmedNote || null,
      changedBy: supervisorId,
      createdAt: now,
    });

    // Only notify when the status actually changes — re-saving the same
    // status (e.g. editing the note) must not spam the student again.
    if (statusChanged) {
      const typeLabel = getRequestTypeLabel(existing.type);
      const statusLabel = REQUEST_STATUS_LABELS_AR[status as RequestStatus];
      const summary = trimmedNote ? trimmedNote.slice(0, 200) : "";
      const message = summary
        ? `تم تحديث حالة طلبك (${typeLabel}) إلى "${statusLabel}". ${summary}`
        : `تم تحديث حالة طلبك (${typeLabel}) إلى "${statusLabel}".`;

      await tx.insert(notification).values({
        id: randomUUID(),
        userId: existing.studentId,
        title: `تحديث حالة الطلب: ${typeLabel}`,
        message,
        type: "request_update",
        read: false,
        relatedId: requestId,
        createdAt: now,
      });
    }
  });

  return { ok: true, status: 200, data: { notified: statusChanged } };
}
