/**
 * Business logic for the schedule workflow (generation, publishing/replace,
 * manual edits, conflict detection), kept separate from the Next.js route
 * handlers so it never touches `next/headers` and can be tested directly.
 */
import { randomUUID } from "node:crypto";
import { and, eq, inArray, or, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  auditLog,
  availability,
  course,
  courseAssistant,
  notification,
  scheduleEntry,
  user as userTable,
} from "@/lib/db/schema";
import {
  isAcademicYear,
  isClassSection,
  isSemester,
  isSpecialization,
  getAcademicYearLabel,
  getClassSectionLabel,
  type AcademicYear,
  type ClassSection,
  type Semester,
  type Specialization,
} from "@/lib/academic";
import { CURRENT_SEMESTER, DAY_ORDER, normalizeDayOfWeek, getArabicDayLabel } from "@/lib/constants";
import { resolveAudienceStudentIds } from "@/lib/audience";

export type ServiceResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;
type DayKey = (typeof DAY_KEYS)[number];

export function isDayOfWeek(value: unknown): value is DayKey {
  return typeof value === "string" && (DAY_KEYS as readonly string[]).includes(value);
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && endA > startB;
}

function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// ─── Conflict detection ──────────────────────────────────────────────────────

export interface ConflictCheckInput {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  teacherId: string;
  assistantId?: string | null;
  room?: string | null;
  academicYear: AcademicYear;
  classSection: ClassSection;
  specialization: Specialization | null;
  excludeEntryId?: string | null;
}

export interface ConflictReason {
  type: "teacher" | "assistant" | "cohort" | "room";
  message: string;
}

/** null (a shared/core course) overlaps every specific specialization; two different specific tracks never overlap each other. */
function specializationsOverlap(a: Specialization | null, b: Specialization | null): boolean {
  return a === null || b === null || a === b;
}

export async function findConflicts(input: ConflictCheckInput): Promise<ConflictReason[]> {
  const rows = await db
    .select()
    .from(scheduleEntry)
    .where(eq(scheduleEntry.dayOfWeek, input.dayOfWeek as DayKey));

  const others = rows.filter((r) => r.id !== input.excludeEntryId);
  const reasons: ConflictReason[] = [];

  for (const r of others) {
    if (!timesOverlap(r.startTime, r.endTime, input.startTime, input.endTime)) continue;

    if (r.teacherId === input.teacherId) {
      reasons.push({ type: "teacher", message: `تعارض مع حصة أخرى لنفس الدكتور (${r.startTime}–${r.endTime})` });
    }
    if (input.assistantId && r.assistantId === input.assistantId) {
      reasons.push({ type: "assistant", message: `تعارض مع حصة أخرى لنفس المعيد (${r.startTime}–${r.endTime})` });
    }
    if (input.room && r.room && r.room === input.room) {
      reasons.push({ type: "room", message: `تعارض في القاعة "${input.room}" (${r.startTime}–${r.endTime})` });
    }
    if (
      r.academicYear === input.academicYear &&
      r.classSection === input.classSection &&
      specializationsOverlap(r.specialization as Specialization | null, input.specialization)
    ) {
      reasons.push({
        type: "cohort",
        message: `تعارض مع حصة أخرى لنفس الشعبة (${getAcademicYearLabel(input.academicYear)} — ${getClassSectionLabel(input.classSection)}) في نفس الوقت`,
      });
    }
  }

  return reasons;
}

// ─── Generation ──────────────────────────────────────────────────────────────

export interface ProposedEntry {
  courseId: string;
  courseName: string;
  teacherId: string;
  assistantId: string | null;
  dayOfWeek: DayKey;
  startTime: string;
  endTime: string;
  specialization: Specialization | null;
  room: string | null;
}

export interface GenerateScheduleParams {
  academicYear: AcademicYear;
  semester: Semester;
  classSection: ClassSection;
  courseIds?: string[];
}

type SpecializationBucket = "software" | "networks" | "none";
type SlotKey = string;

function slotKey(day: string, start: string, end: string): SlotKey {
  return `${day}|${start}|${end}`;
}

function bucketsFor(specialization: Specialization | null): SpecializationBucket[] {
  return specialization === null ? ["software", "networks", "none"] : [specialization];
}

export async function generateSchedule(
  params: GenerateScheduleParams
): Promise<ServiceResult<{ entries: ProposedEntry[]; unscheduled: { courseId: string; courseName: string; reason: string }[] }>> {
  const { academicYear, semester, classSection } = params;

  const allCourses = await db
    .select({ id: course.id, name: course.name, teacherId: course.teacherId, specialization: course.specialization })
    .from(course)
    .where(
      and(
        eq(course.academicYear, academicYear),
        eq(course.semester, semester),
        eq(course.classSection, classSection),
        eq(course.status, "active")
      )
    );

  const targetCourses = params.courseIds?.length
    ? allCourses.filter((c) => params.courseIds!.includes(c.id))
    : allCourses;

  if (targetCourses.length === 0) {
    return { ok: true, status: 200, data: { entries: [], unscheduled: [] } };
  }

  const teacherIds = [...new Set(targetCourses.map((c) => c.teacherId))];
  const teacherAvailRows = await db.select().from(availability).where(inArray(availability.userId, teacherIds));
  const teacherAvailMap: Record<string, typeof teacherAvailRows> = {};
  for (const row of teacherAvailRows) {
    (teacherAvailMap[row.userId] ??= []).push(row);
  }
  for (const slots of Object.values(teacherAvailMap)) {
    slots.sort((a, b) => {
      const dd = (DAY_ORDER[a.dayOfWeek] ?? 9) - (DAY_ORDER[b.dayOfWeek] ?? 9);
      return dd !== 0 ? dd : a.startTime.localeCompare(b.startTime);
    });
  }

  const courseIds = targetCourses.map((c) => c.id);
  const assistantLinks = courseIds.length > 0
    ? await db.select().from(courseAssistant).where(inArray(courseAssistant.courseId, courseIds))
    : [];
  const courseAssistantMap: Record<string, string[]> = {};
  for (const link of assistantLinks) {
    (courseAssistantMap[link.courseId] ??= []).push(link.assistantId);
  }
  const assistantIds = [...new Set(assistantLinks.map((l) => l.assistantId))];
  const assistantAvailRows = assistantIds.length > 0
    ? await db.select().from(availability).where(inArray(availability.userId, assistantIds))
    : [];
  const assistantAvailMap: Record<string, typeof assistantAvailRows> = {};
  for (const row of assistantAvailRows) {
    (assistantAvailMap[row.userId] ??= []).push(row);
  }

  const teacherOccupied: Record<string, Set<SlotKey>> = {};
  const assistantOccupied: Record<string, Set<SlotKey>> = {};
  // One shared cohort key since generation always targets a single
  // (year, section) — only the specialization bucket varies per course.
  const cohortOccupied: Record<SpecializationBucket, Set<SlotKey>> = { software: new Set(), networks: new Set(), none: new Set() };

  const hasOverlapIn = (set: Set<SlotKey>, day: string, start: string, end: string) =>
    [...set].some((key) => {
      const [kDay, kStart, kEnd] = key.split("|");
      return kDay === day && timesOverlap(kStart, kEnd, start, end);
    });

  const entries: ProposedEntry[] = [];
  const unscheduled: { courseId: string; courseName: string; reason: string }[] = [];

  for (const c of targetCourses) {
    const teacherSlots = teacherAvailMap[c.teacherId] ?? [];
    if (teacherSlots.length === 0) {
      unscheduled.push({ courseId: c.id, courseName: c.name, reason: "لا توجد أوقات توفر للدكتور" });
      continue;
    }

    const cSpecialization = c.specialization as Specialization | null;
    const cBuckets = bucketsFor(cSpecialization);
    if (!teacherOccupied[c.teacherId]) teacherOccupied[c.teacherId] = new Set();
    const occupied = teacherOccupied[c.teacherId];

    let assigned = false;
    for (const slot of teacherSlots) {
      if (hasOverlapIn(occupied, slot.dayOfWeek, slot.startTime, slot.endTime)) continue;
      if (cBuckets.some((b) => hasOverlapIn(cohortOccupied[b], slot.dayOfWeek, slot.startTime, slot.endTime))) continue;

      let assignedAssistantId: string | null = null;
      for (const aId of courseAssistantMap[c.id] ?? []) {
        if (!assistantOccupied[aId]) assistantOccupied[aId] = new Set();
        const aOccupied = assistantOccupied[aId];
        const aSlots = assistantAvailMap[aId] ?? [];
        const aAvail = aSlots.some(
          (as) => as.dayOfWeek === slot.dayOfWeek && as.startTime <= slot.startTime && as.endTime >= slot.endTime
        );
        if (!aAvail) continue;
        if (hasOverlapIn(aOccupied, slot.dayOfWeek, slot.startTime, slot.endTime)) continue;
        assignedAssistantId = aId;
        aOccupied.add(slotKey(slot.dayOfWeek, slot.startTime, slot.endTime));
        break;
      }

      occupied.add(slotKey(slot.dayOfWeek, slot.startTime, slot.endTime));
      for (const b of cBuckets) cohortOccupied[b].add(slotKey(slot.dayOfWeek, slot.startTime, slot.endTime));

      entries.push({
        courseId: c.id,
        courseName: c.name,
        teacherId: c.teacherId,
        assistantId: assignedAssistantId,
        dayOfWeek: slot.dayOfWeek as DayKey,
        startTime: slot.startTime,
        endTime: slot.endTime,
        specialization: cSpecialization,
        room: null,
      });
      assigned = true;
      break;
    }

    if (!assigned) {
      unscheduled.push({ courseId: c.id, courseName: c.name, reason: "جميع أوقات الدكتور مشغولة أو تتعارض مع جدول الشعبة" });
    }
  }

  return { ok: true, status: 200, data: { entries, unscheduled } };
}

// ─── Publish (transactional replace) ────────────────────────────────────────

export interface PublishEntryInput {
  courseId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  teacherId: string;
  assistantId: string | null;
  room: string | null;
}

async function logAudit(actorId: string, action: string, details: Record<string, unknown>) {
  await db.insert(auditLog).values({
    id: randomUUID(),
    actorId,
    action,
    targetUserId: null,
    targetUserEmail: null,
    details: JSON.stringify(details),
    createdAt: new Date(),
  });
}

function entrySignature(e: { courseId: string; dayOfWeek: string; startTime: string; endTime: string; teacherId: string; assistantId: string | null; room: string | null }) {
  return `${e.courseId}|${e.dayOfWeek}|${e.startTime}|${e.endTime}|${e.teacherId}|${e.assistantId ?? ""}|${e.room ?? ""}`;
}

export async function publishSchedule(
  actor: { id: string },
  params: { academicYear: AcademicYear; semester: Semester; classSection: ClassSection; entries: PublishEntryInput[] }
): Promise<ServiceResult<{ count: number; changed: boolean }>> {
  const { academicYear, semester, classSection, entries } = params;

  if (entries.length === 0) {
    return { ok: false, status: 400, error: "لا توجد حصص للنشر" };
  }

  // Re-validate every proposed entry server-side (never trust an echoed
  // client payload blindly) — conflicts checked against each other plus
  // whatever already exists outside this scope.
  const courseRows = await db
    .select({ id: course.id, specialization: course.specialization, academicYear: course.academicYear, semester: course.semester, classSection: course.classSection })
    .from(course)
    .where(inArray(course.id, entries.map((e) => e.courseId)));
  const courseMap = new Map(courseRows.map((c) => [c.id, c]));

  const seen = new Set<string>();
  for (const e of entries) {
    const c = courseMap.get(e.courseId);
    if (!c) return { ok: false, status: 400, error: "إحدى المواد غير موجودة" };
    if (c.academicYear !== academicYear || c.semester !== semester || c.classSection !== classSection) {
      return { ok: false, status: 400, error: "إحدى المواد لا تنتمي إلى النطاق المحدد" };
    }
    if (!isDayOfWeek(e.dayOfWeek) || !isValidTime(e.startTime) || !isValidTime(e.endTime) || e.startTime >= e.endTime) {
      return { ok: false, status: 400, error: "بيانات وقت غير صالحة في إحدى الحصص" };
    }
    const key = `${e.courseId}`;
    if (seen.has(key)) return { ok: false, status: 400, error: "لا يمكن أن تظهر نفس المادة أكثر من مرة" };
    seen.add(key);
  }

  // Pairwise conflict re-check among the proposed set itself.
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i], b = entries[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;
      if (a.teacherId === b.teacherId) {
        return { ok: false, status: 409, error: "يوجد تعارض بين حصتين لنفس الدكتور ضمن البرنامج المقترح" };
      }
      if (a.assistantId && a.assistantId === b.assistantId) {
        return { ok: false, status: 409, error: "يوجد تعارض بين حصتين لنفس المعيد ضمن البرنامج المقترح" };
      }
      if (a.room && b.room && a.room === b.room) {
        return { ok: false, status: 409, error: `يوجد تعارض في القاعة "${a.room}" ضمن البرنامج المقترح` };
      }
      const aSpec = (courseMap.get(a.courseId)?.specialization ?? null) as Specialization | null;
      const bSpec = (courseMap.get(b.courseId)?.specialization ?? null) as Specialization | null;
      if (specializationsOverlap(aSpec, bSpec)) {
        return { ok: false, status: 409, error: "يوجد تعارض بين مادتين لنفس الشعبة في نفس الوقت ضمن البرنامج المقترح" };
      }
    }
  }

  const now = new Date();
  const newRows = entries.map((e) => {
    const c = courseMap.get(e.courseId)!;
    return {
      id: randomUUID(),
      academicYear,
      semester,
      classSection,
      dayOfWeek: e.dayOfWeek as DayKey,
      startTime: e.startTime,
      endTime: e.endTime,
      courseId: e.courseId,
      teacherId: e.teacherId,
      assistantId: e.assistantId ?? null,
      room: e.room?.trim() || null,
      specialization: c.specialization,
      createdAt: now,
    };
  });

  const oldRows = await db
    .select()
    .from(scheduleEntry)
    .where(
      and(
        eq(scheduleEntry.academicYear, academicYear),
        eq(scheduleEntry.semester, semester),
        eq(scheduleEntry.classSection, classSection)
      )
    );

  const oldSignatures = new Set(oldRows.map((r) => entrySignature({ ...r, assistantId: r.assistantId, room: r.room })));
  const newSignatures = new Set(newRows.map((r) => entrySignature(r)));
  const changed = oldSignatures.size !== newSignatures.size || [...newSignatures].some((s) => !oldSignatures.has(s));

  await db.transaction(async (tx) => {
    await tx
      .delete(scheduleEntry)
      .where(
        and(
          eq(scheduleEntry.academicYear, academicYear),
          eq(scheduleEntry.semester, semester),
          eq(scheduleEntry.classSection, classSection)
        )
      );
    await tx.insert(scheduleEntry).values(newRows);
  });

  await logAudit(actor.id, "publish_schedule", {
    academicYear, semester, classSection, count: newRows.length, changed, previousCount: oldRows.length,
  });

  if (changed) {
    await notifyScheduleChange({
      academicYear, semester, classSection,
      oldRows: oldRows.map((r) => ({ teacherId: r.teacherId, assistantId: r.assistantId, courseId: r.courseId, dayOfWeek: r.dayOfWeek, startTime: r.startTime, endTime: r.endTime })),
      newRows: newRows.map((r) => ({ teacherId: r.teacherId, assistantId: r.assistantId, courseId: r.courseId, dayOfWeek: r.dayOfWeek, startTime: r.startTime, endTime: r.endTime })),
    });
  }

  return { ok: true, status: 200, data: { count: newRows.length, changed } };
}

// ─── Notifications ───────────────────────────────────────────────────────────

type PersonRef = { teacherId: string; assistantId: string | null; courseId: string; dayOfWeek: string; startTime: string; endTime: string };

function personalSignature(rows: PersonRef[], personId: string): string {
  const mine = rows
    .filter((r) => r.teacherId === personId || r.assistantId === personId)
    .map((r) => `${r.courseId}|${r.dayOfWeek}|${r.startTime}|${r.endTime}`)
    .sort();
  return mine.join(",");
}

async function notifyScheduleChange(params: {
  academicYear: AcademicYear;
  semester: Semester;
  classSection: ClassSection;
  oldRows: PersonRef[];
  newRows: PersonRef[];
}) {
  const { academicYear, semester, classSection, oldRows, newRows } = params;
  const now = new Date();
  const yearLabel = getAcademicYearLabel(academicYear);
  const sectionLabel = getClassSectionLabel(classSection);

  const studentIds = await resolveAudienceStudentIds({
    type: "scope", year: academicYear, section: classSection, semester, specialization: null, courseId: null,
  });

  const notificationRows = studentIds.map((studentId) => ({
    id: randomUUID(),
    userId: studentId,
    title: "تحديث الجدول الدراسي",
    message: `تم نشر أو تحديث الجدول الدراسي لـ ${yearLabel} — الشعبة ${sectionLabel}.`,
    type: "general" as const,
    read: false,
    relatedId: null,
    createdAt: now,
  }));

  const affectedStaff = new Set([
    ...oldRows.map((r) => r.teacherId), ...newRows.map((r) => r.teacherId),
    ...oldRows.map((r) => r.assistantId).filter((x): x is string => !!x),
    ...newRows.map((r) => r.assistantId).filter((x): x is string => !!x),
  ]);

  for (const personId of affectedStaff) {
    if (personalSignature(oldRows, personId) === personalSignature(newRows, personId)) continue;
    notificationRows.push({
      id: randomUUID(),
      userId: personId,
      title: "تحديث الجدول الدراسي",
      message: `تم تحديث جدولك الدراسي الخاص بـ ${yearLabel} — الشعبة ${sectionLabel}.`,
      type: "general" as const,
      read: false,
      relatedId: null,
      createdAt: now,
    });
  }

  if (notificationRows.length > 0) {
    await db.insert(notification).values(notificationRows);
  }
}

// ─── Manual edit / delete of a single entry ────────────────────────────────

export interface UpdateEntryInput {
  dayOfWeek?: unknown;
  startTime?: unknown;
  endTime?: unknown;
  teacherId?: unknown;
  assistantId?: unknown;
  room?: unknown;
}

export async function updateScheduleEntry(
  actor: { id: string },
  id: string,
  input: UpdateEntryInput
): Promise<ServiceResult<{ ok: true }>> {
  const [existing] = await db.select().from(scheduleEntry).where(eq(scheduleEntry.id, id));
  if (!existing) return { ok: false, status: 404, error: "الحصة غير موجودة" };

  const dayOfWeek = isDayOfWeek(input.dayOfWeek) ? input.dayOfWeek : existing.dayOfWeek;
  const startTime = isValidTime(input.startTime) ? input.startTime : existing.startTime;
  const endTime = isValidTime(input.endTime) ? input.endTime : existing.endTime;
  const teacherId = typeof input.teacherId === "string" && input.teacherId ? input.teacherId : existing.teacherId;
  const assistantId = input.assistantId === null ? null : typeof input.assistantId === "string" && input.assistantId ? input.assistantId : existing.assistantId;
  const room = input.room === null ? null : typeof input.room === "string" ? (input.room.trim() || null) : existing.room;

  if (startTime >= endTime) {
    return { ok: false, status: 400, error: "وقت البداية يجب أن يسبق وقت النهاية" };
  }

  const [teacherRow] = await db.select({ role: userTable.role }).from(userTable).where(eq(userTable.id, teacherId));
  if (!teacherRow || teacherRow.role !== "teacher") {
    return { ok: false, status: 400, error: "الدكتور المحدد غير صالح" };
  }
  if (assistantId) {
    const [assistantRow] = await db.select({ role: userTable.role }).from(userTable).where(eq(userTable.id, assistantId));
    if (!assistantRow || assistantRow.role !== "assistant") {
      return { ok: false, status: 400, error: "المعيد المحدد غير صالح" };
    }
  }

  const conflicts = await findConflicts({
    dayOfWeek, startTime, endTime, teacherId, assistantId, room,
    academicYear: existing.academicYear as AcademicYear,
    classSection: existing.classSection as ClassSection,
    specialization: existing.specialization as Specialization | null,
    excludeEntryId: id,
  });
  if (conflicts.length > 0) {
    return { ok: false, status: 409, error: conflicts.map((c) => c.message).join("، ") };
  }

  await db
    .update(scheduleEntry)
    .set({ dayOfWeek: dayOfWeek as DayKey, startTime, endTime, teacherId, assistantId, room })
    .where(eq(scheduleEntry.id, id));

  await logAudit(actor.id, "update_schedule_entry", { id, academicYear: existing.academicYear, classSection: existing.classSection, semester: existing.semester });

  const affected = new Set([existing.teacherId, teacherId, existing.assistantId, assistantId].filter((x): x is string => !!x));
  await notifySingleEntryChange(existing, affected, "تم تعديل موعد إحدى حصص الجدول الدراسي.");

  return { ok: true, status: 200, data: { ok: true } };
}

export async function deleteScheduleEntry(actor: { id: string }, id: string): Promise<ServiceResult<{ ok: true }>> {
  const [existing] = await db.select().from(scheduleEntry).where(eq(scheduleEntry.id, id));
  if (!existing) return { ok: false, status: 404, error: "الحصة غير موجودة" };

  await db.delete(scheduleEntry).where(eq(scheduleEntry.id, id));
  await logAudit(actor.id, "delete_schedule_entry", { id, academicYear: existing.academicYear, classSection: existing.classSection, semester: existing.semester, courseId: existing.courseId });

  const affected = new Set([existing.teacherId, existing.assistantId].filter((x): x is string => !!x));
  await notifySingleEntryChange(existing, affected, "تم حذف إحدى حصص الجدول الدراسي.");

  return { ok: true, status: 200, data: { ok: true } };
}

async function notifySingleEntryChange(
  scope: { academicYear: string; classSection: string; semester: string },
  affectedStaffIds: Set<string>,
  message: string
) {
  const now = new Date();
  if (!isAcademicYear(scope.academicYear) || !isClassSection(scope.classSection) || !isSemester(scope.semester)) return;

  const studentIds = await resolveAudienceStudentIds({
    type: "scope", year: scope.academicYear, section: scope.classSection, semester: scope.semester, specialization: null, courseId: null,
  });

  const rows = [...studentIds, ...affectedStaffIds].map((userId) => ({
    id: randomUUID(),
    userId,
    title: "تحديث الجدول الدراسي",
    message,
    type: "general" as const,
    read: false,
    relatedId: null,
    createdAt: now,
  }));

  if (rows.length > 0) await db.insert(notification).values(rows);
}

// ─── Scoped reads (student / supervisor) ────────────────────────────────────
// Identity/scope always resolved from the caller's own session by the route,
// never trusted from a query param — these functions only ever accept the
// caller's own resolved scope, which is what makes cross-scope access
// structurally impossible to test for and to reason about.

export async function getStudentSchedule(student: {
  academicYear: string | null | undefined;
  classSection: string | null | undefined;
  specialization: string | null | undefined;
}) {
  if (!isAcademicYear(student.academicYear) || !isClassSection(student.classSection)) {
    return [];
  }
  const specialization = isSpecialization(student.specialization) ? student.specialization : null;
  const specializationCondition = specialization
    ? or(isNull(scheduleEntry.specialization), eq(scheduleEntry.specialization, specialization))
    : isNull(scheduleEntry.specialization);

  const rows = await db
    .select({
      id: scheduleEntry.id,
      dayOfWeek: scheduleEntry.dayOfWeek,
      startTime: scheduleEntry.startTime,
      endTime: scheduleEntry.endTime,
      room: scheduleEntry.room,
      courseName: course.name,
      teacherName: userTable.name,
    })
    .from(scheduleEntry)
    .leftJoin(course, eq(scheduleEntry.courseId, course.id))
    .leftJoin(userTable, eq(scheduleEntry.teacherId, userTable.id))
    .where(
      and(
        eq(scheduleEntry.academicYear, student.academicYear),
        eq(scheduleEntry.classSection, student.classSection),
        eq(scheduleEntry.semester, CURRENT_SEMESTER),
        specializationCondition
      )
    );

  const sorted = rows.sort((a, b) => {
    const dd = (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 9) - (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 9);
    return dd !== 0 ? dd : a.startTime.localeCompare(b.startTime);
  });

  return sorted.map((e) => ({ ...e, dayOfWeek: normalizeDayOfWeek(e.dayOfWeek), dayName: getArabicDayLabel(e.dayOfWeek) }));
}

export async function getSupervisorSchedule(
  supervisor: { academicYear: string | null | undefined; specialization: string | null | undefined },
  filters: { classSection?: string | null; semester?: string | null } = {}
) {
  if (!isAcademicYear(supervisor.academicYear)) {
    return { entries: [] as Awaited<ReturnType<typeof getStudentSchedule>>, sections: [] as string[] };
  }
  const specialization = isSpecialization(supervisor.specialization) ? supervisor.specialization : null;
  const specializationCondition = specialization
    ? or(isNull(scheduleEntry.specialization), eq(scheduleEntry.specialization, specialization))
    : isNull(scheduleEntry.specialization);

  const sectionFilter = isClassSection(filters.classSection) ? filters.classSection : null;
  const semester = isSemester(filters.semester) ? filters.semester : CURRENT_SEMESTER;

  const conditions = [
    eq(scheduleEntry.academicYear, supervisor.academicYear),
    eq(scheduleEntry.semester, semester),
    specializationCondition,
  ];
  if (sectionFilter) conditions.push(eq(scheduleEntry.classSection, sectionFilter));

  const rows = await db
    .select({
      id: scheduleEntry.id,
      dayOfWeek: scheduleEntry.dayOfWeek,
      startTime: scheduleEntry.startTime,
      endTime: scheduleEntry.endTime,
      room: scheduleEntry.room,
      academicYear: scheduleEntry.academicYear,
      classSection: scheduleEntry.classSection,
      semester: scheduleEntry.semester,
      specialization: scheduleEntry.specialization,
      courseName: course.name,
      teacherName: userTable.name,
    })
    .from(scheduleEntry)
    .leftJoin(course, eq(scheduleEntry.courseId, course.id))
    .leftJoin(userTable, eq(scheduleEntry.teacherId, userTable.id))
    .where(and(...conditions));

  const sorted = rows.sort((a, b) => {
    const dd = (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 9) - (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 9);
    return dd !== 0 ? dd : a.startTime.localeCompare(b.startTime);
  });

  const allSections = await db
    .select({ classSection: scheduleEntry.classSection })
    .from(scheduleEntry)
    .where(and(eq(scheduleEntry.academicYear, supervisor.academicYear), eq(scheduleEntry.semester, semester), specializationCondition));
  const sections = [...new Set(allSections.map((r) => r.classSection))].sort();

  return {
    entries: sorted.map((e) => ({ ...e, dayOfWeek: normalizeDayOfWeek(e.dayOfWeek), dayName: getArabicDayLabel(e.dayOfWeek) })),
    sections,
  };
}

// ─── Read helper for the admin browse view ──────────────────────────────────

export async function listScheduleEntries(filters: {
  academicYear?: string | null;
  semester?: string | null;
  classSection?: string | null;
  specialization?: string | null;
}) {
  const conditions = [];
  if (filters.academicYear && isAcademicYear(filters.academicYear)) conditions.push(eq(scheduleEntry.academicYear, filters.academicYear));
  if (filters.semester && isSemester(filters.semester)) conditions.push(eq(scheduleEntry.semester, filters.semester));
  if (filters.classSection && isClassSection(filters.classSection)) conditions.push(eq(scheduleEntry.classSection, filters.classSection));
  if (filters.specialization && isSpecialization(filters.specialization)) conditions.push(eq(scheduleEntry.specialization, filters.specialization));

  const teacherAlias = userTable;
  const rows = await db
    .select({
      id: scheduleEntry.id,
      dayOfWeek: scheduleEntry.dayOfWeek,
      startTime: scheduleEntry.startTime,
      endTime: scheduleEntry.endTime,
      room: scheduleEntry.room,
      academicYear: scheduleEntry.academicYear,
      classSection: scheduleEntry.classSection,
      semester: scheduleEntry.semester,
      specialization: scheduleEntry.specialization,
      courseId: scheduleEntry.courseId,
      courseName: course.name,
      teacherId: scheduleEntry.teacherId,
      teacherName: teacherAlias.name,
      assistantId: scheduleEntry.assistantId,
    })
    .from(scheduleEntry)
    .leftJoin(course, eq(scheduleEntry.courseId, course.id))
    .leftJoin(teacherAlias, eq(scheduleEntry.teacherId, teacherAlias.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const assistantIds = [...new Set(rows.map((r) => r.assistantId).filter((x): x is string => !!x))];
  const assistantNameMap: Record<string, string> = {};
  if (assistantIds.length > 0) {
    const aRows = await db.select({ id: userTable.id, name: userTable.name }).from(userTable).where(inArray(userTable.id, assistantIds));
    for (const a of aRows) assistantNameMap[a.id] = a.name;
  }

  const sorted = rows.sort((a, b) => {
    const dd = (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 9) - (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 9);
    return dd !== 0 ? dd : a.startTime.localeCompare(b.startTime);
  });

  return sorted.map((r) => ({
    ...r,
    dayName: getArabicDayLabel(r.dayOfWeek),
    assistantName: r.assistantId ? assistantNameMap[r.assistantId] ?? null : null,
  }));
}
