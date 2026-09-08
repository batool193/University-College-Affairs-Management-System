/**
 * Business logic for the announcement workflow, separated from the Next.js
 * route handlers (same convention as lib/requests-service.ts) — no
 * `next/headers` dependency, so it's directly callable from tests without
 * a live request context. Route handlers resolve the session and translate
 * these results into HTTP responses.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { announcement, course, courseAssistant, notification, user as userTable } from "@/lib/db/schema";
import {
  isAcademicYear,
  isSpecialization,
  requiresSpecialization,
} from "@/lib/academic";
import {
  buildStudentAnnouncementConditions,
  describeAudienceFilter,
  getMatchingCourseIdsForStudent,
  normalizeAudienceFilter,
  resolveAudienceStudentIds,
  type AudienceFilter,
  type RawAudienceInput,
} from "@/lib/audience";

export type AnnouncementAuthorRole = "teacher" | "supervisor" | "assistant" | "admin";

export interface AnnouncementAuthor {
  id: string;
  role: AnnouncementAuthorRole;
  academicYear?: string | null;
  specialization?: string | null;
}

export type ServiceResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

/**
 * Applies each role's targeting restrictions and returns the audience
 * filter the announcement will actually be stored/matched with. This is
 * the single place author-scope rules are enforced — every route (create
 * and update) goes through it, so a rule change never needs to be repeated.
 */
async function resolveAuthorizedFilter(
  author: AnnouncementAuthor,
  input: RawAudienceInput
): Promise<{ ok: true; filter: AudienceFilter; courseName: string | null } | { ok: false; status: number; error: string }> {
  if (author.role === "admin") {
    const result = await normalizeAudienceFilter(input);
    if (!result.ok) return { ok: false, status: 400, error: result.error };
    const courseName = result.filter.courseId ? await getCourseName(result.filter.courseId) : null;
    return { ok: true, filter: result.filter, courseName };
  }

  if (author.role === "teacher" || author.role === "assistant") {
    const courseId = typeof input.targetCourseId === "string" ? input.targetCourseId : "";
    if (!courseId) return { ok: false, status: 400, error: "يجب اختيار المادة" };

    const [courseRow] = await db.select().from(course).where(eq(course.id, courseId));
    if (!courseRow) return { ok: false, status: 404, error: "المادة غير موجودة" };

    if (author.role === "teacher") {
      if (courseRow.teacherId !== author.id) {
        return { ok: false, status: 403, error: "لا يمكنك استهداف مادة لا تُدرّسها" };
      }
    } else {
      const [assignment] = await db
        .select({ id: courseAssistant.id })
        .from(courseAssistant)
        .where(and(eq(courseAssistant.courseId, courseId), eq(courseAssistant.assistantId, author.id)));
      if (!assignment) {
        return { ok: false, status: 403, error: "لا يمكنك استهداف مادة لست معيّناً عليها" };
      }
    }

    const filter: AudienceFilter = {
      type: "course",
      year: courseRow.academicYear,
      section: courseRow.classSection,
      semester: courseRow.semester,
      specialization: courseRow.specialization,
      courseId,
    };
    return { ok: true, filter, courseName: courseRow.name };
  }

  // supervisor: locked to their own academicYear + specialization; may
  // optionally narrow further by section/semester, but can never widen to
  // "all", another year, another specialization, or a course.
  if (!isAcademicYear(author.academicYear)) {
    return { ok: false, status: 409, error: "لم يتم تحديد سنتك الدراسية كمشرف، يرجى التواصل مع الإدارة" };
  }
  if (requiresSpecialization(author.academicYear) && !isSpecialization(author.specialization)) {
    return { ok: false, status: 409, error: "لم يتم تحديد تخصصك كمشرف، يرجى التواصل مع الإدارة" };
  }

  const result = await normalizeAudienceFilter({
    targetType: "scope",
    targetYear: author.academicYear,
    targetSection: input.targetSection,
    targetSemester: input.targetSemester,
    targetSpecialization: author.specialization,
  });
  if (!result.ok) return { ok: false, status: 400, error: result.error };
  return { ok: true, filter: result.filter, courseName: null };
}

async function getCourseName(courseId: string): Promise<string | null> {
  const [row] = await db.select({ name: course.name }).from(course).where(eq(course.id, courseId));
  return row?.name ?? null;
}

interface AnnouncementInput {
  title?: unknown;
  content?: unknown;
  targetType?: unknown;
  targetSection?: unknown;
  targetSemester?: unknown;
  targetCourseId?: unknown;
}

export async function createAnnouncement(
  author: AnnouncementAuthor,
  body: AnnouncementInput
): Promise<ServiceResult<{ id: string; audienceSummary: string; recipientCount: number }>> {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!title || !content) {
    return { ok: false, status: 400, error: "العنوان والمحتوى مطلوبان" };
  }

  const rawInput: RawAudienceInput = {
    targetType: typeof body.targetType === "string" ? body.targetType : undefined,
    targetSection: typeof body.targetSection === "string" ? body.targetSection : undefined,
    targetSemester: typeof body.targetSemester === "string" ? body.targetSemester : undefined,
    targetCourseId: typeof body.targetCourseId === "string" ? body.targetCourseId : undefined,
  };

  const resolved = await resolveAuthorizedFilter(author, rawInput);
  if (!resolved.ok) return { ok: false, status: resolved.status, error: resolved.error };
  const { filter, courseName } = resolved;

  const recipientIds = await resolveAudienceStudentIds(filter);
  const now = new Date();
  const id = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(announcement).values({
      id,
      title,
      content,
      authorId: author.id,
      authorRole: author.role,
      targetType: filter.type,
      targetYear: filter.year,
      targetSection: filter.section,
      targetCourseId: filter.courseId,
      targetSemester: filter.semester,
      targetSpecialization: filter.specialization,
      createdAt: now,
      updatedAt: now,
    });

    if (recipientIds.length > 0) {
      await tx.insert(notification).values(
        recipientIds.map((studentId) => ({
          id: randomUUID(),
          userId: studentId,
          title: "إعلان جديد",
          message: title,
          type: "new_announcement" as const,
          read: false,
          relatedId: id,
          createdAt: now,
        }))
      );
    }
  });

  return {
    ok: true,
    status: 200,
    data: { id, audienceSummary: describeAudienceFilter(filter, courseName), recipientCount: recipientIds.length },
  };
}

export async function updateAnnouncement(
  author: AnnouncementAuthor,
  announcementId: string,
  body: AnnouncementInput
): Promise<ServiceResult<{ audienceSummary: string; newlyNotified: number }>> {
  const ownershipCondition =
    author.role === "admin" ? eq(announcement.id, announcementId) : and(eq(announcement.id, announcementId), eq(announcement.authorId, author.id));

  const [existing] = await db.select().from(announcement).where(ownershipCondition);
  if (!existing) return { ok: false, status: 404, error: "الإعلان غير موجود" };

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!title || !content) {
    return { ok: false, status: 400, error: "العنوان والمحتوى مطلوبان" };
  }

  const rawInput: RawAudienceInput = {
    targetType: typeof body.targetType === "string" ? body.targetType : undefined,
    targetSection: typeof body.targetSection === "string" ? body.targetSection : undefined,
    targetSemester: typeof body.targetSemester === "string" ? body.targetSemester : undefined,
    targetCourseId: typeof body.targetCourseId === "string" ? body.targetCourseId : undefined,
  };

  const resolved = await resolveAuthorizedFilter(author, rawInput);
  if (!resolved.ok) return { ok: false, status: resolved.status, error: resolved.error };
  const { filter, courseName } = resolved;

  // Predictable edit-time notification policy: only students newly added
  // to the audience are notified. Students already notified for this
  // announcement never receive a second "new announcement" notification
  // just because its content or audience was edited.
  const newAudience = await resolveAudienceStudentIds(filter);
  const previouslyNotified = await db
    .select({ userId: notification.userId })
    .from(notification)
    .where(and(eq(notification.relatedId, announcementId), eq(notification.type, "new_announcement")));
  const alreadyNotified = new Set(previouslyNotified.map((r) => r.userId));
  const newlyNotifiedIds = newAudience.filter((studentId) => !alreadyNotified.has(studentId));

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(announcement)
      .set({
        title,
        content,
        targetType: filter.type,
        targetYear: filter.year,
        targetSection: filter.section,
        targetCourseId: filter.courseId,
        targetSemester: filter.semester,
        targetSpecialization: filter.specialization,
        updatedAt: now,
      })
      .where(eq(announcement.id, announcementId));

    if (newlyNotifiedIds.length > 0) {
      await tx.insert(notification).values(
        newlyNotifiedIds.map((studentId) => ({
          id: randomUUID(),
          userId: studentId,
          title: "إعلان جديد",
          message: title,
          type: "new_announcement" as const,
          read: false,
          relatedId: announcementId,
          createdAt: now,
        }))
      );
    }
  });

  return {
    ok: true,
    status: 200,
    data: { audienceSummary: describeAudienceFilter(filter, courseName), newlyNotified: newlyNotifiedIds.length },
  };
}

/**
 * Deletion decision (documented, not just implemented): notifications are
 * RETAINED as historical records. `notification.relatedId` is a plain text
 * column (no foreign key to `announcement`), so a student's notification
 * history — "you were notified about X" — still makes sense even after the
 * source announcement is gone, the same way an email doesn't un-send
 * itself when the sender deletes their draft. Only the announcement row
 * itself is removed.
 */
export async function deleteAnnouncement(author: AnnouncementAuthor, announcementId: string): Promise<ServiceResult<{ ok: true }>> {
  const ownershipCondition =
    author.role === "admin" ? eq(announcement.id, announcementId) : and(eq(announcement.id, announcementId), eq(announcement.authorId, author.id));

  const [existing] = await db.select({ id: announcement.id }).from(announcement).where(ownershipCondition);
  if (!existing) return { ok: false, status: 404, error: "الإعلان غير موجود" };

  await db.delete(announcement).where(eq(announcement.id, announcementId));
  return { ok: true, status: 200, data: { ok: true } };
}

async function attachCourseNames<T extends { targetCourseId: string | null }>(rows: T[]): Promise<(T & { targetCourseName: string | null })[]> {
  const courseIds = [...new Set(rows.map((r) => r.targetCourseId).filter((id): id is string => !!id))];
  const nameMap: Record<string, string> = {};
  if (courseIds.length > 0) {
    const allCourses = await db.select({ id: course.id, name: course.name }).from(course).where(inArray(course.id, courseIds));
    for (const c of allCourses) nameMap[c.id] = c.name;
  }
  return rows.map((r) => ({ ...r, targetCourseName: r.targetCourseId ? (nameMap[r.targetCourseId] ?? null) : null }));
}

export async function listAnnouncementsForAuthor(author: AnnouncementAuthor) {
  const condition = author.role === "admin" ? undefined : eq(announcement.authorId, author.id);
  const rows = await db.select().from(announcement).where(condition).orderBy(desc(announcement.createdAt));
  const withCourseNames = await attachCourseNames(rows);
  return withCourseNames.map((a) => ({ ...a, createdAt: serializeDate(a.createdAt), updatedAt: serializeDate(a.updatedAt) }));
}

export async function getAnnouncementForAuthor(author: AnnouncementAuthor, announcementId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const ownershipCondition =
    author.role === "admin" ? eq(announcement.id, announcementId) : and(eq(announcement.id, announcementId), eq(announcement.authorId, author.id));

  const [row] = await db.select().from(announcement).where(ownershipCondition);
  if (!row) return { ok: false, status: 404, error: "الإعلان غير موجود" };

  const courseName = row.targetCourseId ? await getCourseName(row.targetCourseId) : null;
  return {
    ok: true,
    status: 200,
    data: {
      ...row,
      createdAt: serializeDate(row.createdAt),
      updatedAt: serializeDate(row.updatedAt),
      targetCourseName: courseName,
    },
  };
}

export async function listAnnouncementsForStudent(student: {
  id: string;
  academicYear: string | null | undefined;
  classSection: string | null | undefined;
  specialization: string | null | undefined;
}) {
  const courseIds = await getMatchingCourseIdsForStudent(student);
  const conditions = buildStudentAnnouncementConditions(student, courseIds);

  const rows = await db
    .select({
      id: announcement.id,
      title: announcement.title,
      content: announcement.content,
      authorRole: announcement.authorRole,
      targetType: announcement.targetType,
      targetYear: announcement.targetYear,
      targetSection: announcement.targetSection,
      targetSemester: announcement.targetSemester,
      targetSpecialization: announcement.targetSpecialization,
      targetCourseId: announcement.targetCourseId,
      createdAt: announcement.createdAt,
      authorName: userTable.name,
    })
    .from(announcement)
    .leftJoin(userTable, eq(announcement.authorId, userTable.id))
    .where(or(...conditions))
    .orderBy(desc(announcement.createdAt))
    .limit(50);

  const withCourseNames = await attachCourseNames(rows);
  return withCourseNames.map((a) => ({ ...a, createdAt: serializeDate(a.createdAt) }));
}
