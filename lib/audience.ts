/**
 * Centralized audience resolver — the single place that decides "which
 * students does this piece of targeted content apply to". Shared by
 * announcements today; course-scoped student routes (courses, assignments,
 * dashboard) reuse `getMatchingCourseIdsForStudent` so the same "does this
 * course match my scope" rule isn't re-implemented per route.
 *
 * Two directions, both driven by the same canonical dimensions
 * (academicYear / classSection / specialization / semester), never by
 * Arabic labels:
 *   - resolveAudienceStudentIds(filter)      → which students see/receive it
 *   - buildStudentAnnouncementConditions(...)  → does a given announcement
 *     match a specific student's own scope (used for the student's list)
 *
 * A null dimension always means "no filter on this dimension" (wildcard),
 * never "match nothing" — this is what makes combinations
 * (year + specialization + section + semester) expressible at all.
 */
import { and, eq, inArray, isNull, or, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { announcement, course, user as userTable } from "@/lib/db/schema";
import {
  isAcademicYear,
  isClassSection,
  isSemester,
  isSpecialization,
  getAcademicYearLabel,
  getClassSectionLabel,
  getSemesterLabel,
  getSpecializationLabel,
  type AcademicYear,
  type ClassSection,
  type Semester,
  type Specialization,
} from "@/lib/academic";
import { CURRENT_SEMESTER } from "@/lib/constants";

export const AUDIENCE_TYPES = ["all", "scope", "course"] as const;
export type AudienceType = (typeof AUDIENCE_TYPES)[number];

export function isAudienceType(value: string | null | undefined): value is AudienceType {
  return !!value && (AUDIENCE_TYPES as readonly string[]).includes(value);
}

export interface AudienceFilter {
  type: AudienceType;
  year: AcademicYear | null;
  section: ClassSection | null;
  semester: Semester | null;
  specialization: Specialization | null;
  courseId: string | null;
}

export interface RawAudienceInput {
  targetType?: string | null;
  targetYear?: string | null;
  targetSection?: string | null;
  targetSemester?: string | null;
  targetSpecialization?: string | null;
  targetCourseId?: string | null;
}

/**
 * Structural validation only (well-formed values, required combinations).
 * Author-permission restrictions (a supervisor may only pick their own
 * year, a teacher only their own courses, ...) are enforced separately in
 * lib/announcements-service.ts, since that's a business rule about *who is
 * asking*, not about whether the filter shape itself is valid.
 */
export function validateAudienceFilter(input: RawAudienceInput): string | null {
  if (input.targetType && !isAudienceType(input.targetType)) {
    return "نوع الجمهور المستهدف غير صالح";
  }
  const type = input.targetType ?? "all";

  if (type === "course" && !input.targetCourseId) {
    return "يجب اختيار المادة";
  }

  if (type === "scope") {
    if (input.targetYear && !isAcademicYear(input.targetYear)) return "السنة الدراسية غير صالحة";
    if (input.targetSection && !isClassSection(input.targetSection)) return "الشعبة غير صالحة";
    if (input.targetSemester && !isSemester(input.targetSemester)) return "الفصل الدراسي غير صالح";
    if (input.targetSpecialization && !isSpecialization(input.targetSpecialization)) return "التخصص غير صالح";
    if (!input.targetYear && !input.targetSection && !input.targetSemester && !input.targetSpecialization) {
      return "يجب تحديد معيار واحد على الأقل عند اختيار نطاق مخصص";
    }
  }

  return null;
}

/**
 * Turns raw request input into a fully-typed AudienceFilter. For "course"
 * type, year/section/semester/specialization are *derived from the course
 * row itself* — never trusted from the caller — so a client can't submit a
 * course target with a mismatched scope.
 */
export async function normalizeAudienceFilter(
  input: RawAudienceInput
): Promise<{ ok: true; filter: AudienceFilter } | { ok: false; error: string }> {
  const validationError = validateAudienceFilter(input);
  if (validationError) return { ok: false, error: validationError };

  const type: AudienceType = isAudienceType(input.targetType) ? input.targetType : "all";

  if (type === "all") {
    return { ok: true, filter: { type: "all", year: null, section: null, semester: null, specialization: null, courseId: null } };
  }

  if (type === "course") {
    const courseId = input.targetCourseId as string;
    const [courseRow] = await db.select().from(course).where(eq(course.id, courseId));
    if (!courseRow) return { ok: false, error: "المادة غير موجودة" };
    return {
      ok: true,
      filter: {
        type: "course",
        year: courseRow.academicYear,
        section: courseRow.classSection,
        semester: courseRow.semester,
        specialization: courseRow.specialization,
        courseId,
      },
    };
  }

  return {
    ok: true,
    filter: {
      type: "scope",
      year: isAcademicYear(input.targetYear) ? input.targetYear : null,
      section: isClassSection(input.targetSection) ? input.targetSection : null,
      semester: isSemester(input.targetSemester) ? input.targetSemester : null,
      specialization: isSpecialization(input.targetSpecialization) ? input.targetSpecialization : null,
      courseId: null,
    },
  };
}

/**
 * Resolves the exact set of active student user IDs matching an audience
 * filter. This is the fan-out source for notifications — it must never
 * return a student outside the intended audience.
 */
export async function resolveAudienceStudentIds(filter: AudienceFilter): Promise<string[]> {
  if (filter.type === "all") {
    const rows = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(and(eq(userTable.role, "student"), eq(userTable.isActive, true)));
    return rows.map((r) => r.id);
  }

  // A student has no stored "current semester" of their own — it's
  // whichever semester is presently active college-wide. An announcement
  // scoped to a non-current semester currently has no live recipients.
  if (filter.semester && filter.semester !== CURRENT_SEMESTER) {
    return [];
  }

  const conditions = [eq(userTable.role, "student"), eq(userTable.isActive, true)];
  if (filter.year) conditions.push(eq(userTable.academicYear, filter.year));
  if (filter.section) conditions.push(eq(userTable.classSection, filter.section));
  if (filter.specialization) conditions.push(eq(userTable.specialization, filter.specialization));

  const rows = await db.select({ id: userTable.id }).from(userTable).where(and(...conditions));
  return [...new Set(rows.map((r) => r.id))];
}

/**
 * Students whose own scope matches a given course — shared by assignment
 * and grading notifications so both use the exact same resolution logic as
 * course-targeted announcements instead of re-deriving it.
 */
export async function resolveStudentIdsForCourse(courseId: string): Promise<string[]> {
  const [courseRow] = await db.select().from(course).where(eq(course.id, courseId));
  if (!courseRow) return [];
  return resolveAudienceStudentIds({
    type: "scope",
    year: courseRow.academicYear,
    section: courseRow.classSection,
    semester: courseRow.semester,
    specialization: courseRow.specialization,
    courseId: null,
  });
}

/**
 * The courses whose scope matches a given student — shared by every
 * student-facing route that needs "my courses" (announcements,
 * assignments, courses list, dashboard) instead of each one inlining the
 * same and()/or() condition.
 */
export async function getMatchingCourseIdsForStudent(student: {
  academicYear: string | null | undefined;
  classSection: string | null | undefined;
  specialization: string | null | undefined;
}): Promise<string[]> {
  if (!isAcademicYear(student.academicYear) || !isClassSection(student.classSection)) return [];

  const specializationCondition =
    student.specialization && isSpecialization(student.specialization)
      ? or(isNull(course.specialization), eq(course.specialization, student.specialization))
      : isNull(course.specialization);

  const rows = await db
    .select({ id: course.id })
    .from(course)
    .where(
      and(
        eq(course.academicYear, student.academicYear),
        eq(course.classSection, student.classSection),
        eq(course.semester, CURRENT_SEMESTER),
        eq(course.status, "active"),
        specializationCondition
      )
    );
  return rows.map((r) => r.id);
}

/**
 * The OR-able condition list for "announcements visible to this student",
 * given their own scope and the courses that match it. A null dimension on
 * the announcement means "no filter" (matches any student value, including
 * a student with no value set for that dimension).
 */
export function buildStudentAnnouncementConditions(
  student: {
    academicYear: string | null | undefined;
    classSection: string | null | undefined;
    specialization: string | null | undefined;
  },
  matchedCourseIds: string[]
): SQL[] {
  const conditions: SQL[] = [eq(announcement.targetType, "all")];

  const yearCondition = student.academicYear
    ? or(isNull(announcement.targetYear), eq(announcement.targetYear, student.academicYear as AcademicYear))!
    : isNull(announcement.targetYear);
  const sectionCondition = student.classSection
    ? or(isNull(announcement.targetSection), eq(announcement.targetSection, student.classSection as ClassSection))!
    : isNull(announcement.targetSection);
  const specializationCondition = student.specialization
    ? or(isNull(announcement.targetSpecialization), eq(announcement.targetSpecialization, student.specialization as Specialization))!
    : isNull(announcement.targetSpecialization);
  const semesterCondition = or(isNull(announcement.targetSemester), eq(announcement.targetSemester, CURRENT_SEMESTER))!;

  conditions.push(and(eq(announcement.targetType, "scope"), yearCondition, sectionCondition, specializationCondition, semesterCondition)!);

  if (matchedCourseIds.length > 0) {
    conditions.push(and(eq(announcement.targetType, "course"), inArray(announcement.targetCourseId, matchedCourseIds))!);
  }

  return conditions;
}

/** Readable Arabic summary of an audience filter, for pre-submission review and display. */
export function describeAudienceFilter(filter: AudienceFilter, courseName?: string | null): string {
  if (filter.type === "all") return "جميع الطلاب";

  const parts: string[] = [];
  if (filter.year) parts.push(getAcademicYearLabel(filter.year));
  if (filter.specialization) parts.push(getSpecializationLabel(filter.specialization));
  if (filter.section) parts.push(`الشعبة ${getClassSectionLabel(filter.section)}`);
  if (filter.semester) parts.push(getSemesterLabel(filter.semester));

  if (filter.type === "course") {
    const suffix = parts.length > 0 ? ` (${parts.join("، ")})` : "";
    return `طلاب مادة "${courseName ?? "—"}"${suffix}`;
  }

  return parts.length > 0 ? `طلاب: ${parts.join("، ")}` : "جميع الطلاب (بلا قيود إضافية)";
}
