import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assignment,
  assignmentSubmission,
  course,
  notification,
  request,
  scheduleEntry,
} from "@/lib/db/schema";
import { eq, and, or, isNull, inArray, sql, asc } from "drizzle-orm";
import { CURRENT_SEMESTER, getArabicDayLabel } from "@/lib/constants";
import { isAcademicYear, isClassSection, isSpecialization } from "@/lib/academic";
import { getMatchingCourseIdsForStudent } from "@/lib/audience";
import { listAnnouncementsForStudent } from "@/lib/announcements-service";
import { withPerf } from "@/lib/perf";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

const JS_DAY_MAP: Record<number, "sunday" | "monday" | "tuesday" | "wednesday" | "thursday"> = {
  0: "sunday",
  1: "monday",
  2: "tuesday",
  3: "wednesday",
  4: "thursday",
};

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  return withPerf("GET /api/student/dashboard", () => handle(u));
}

async function handle(u: User) {
  const todayJs = new Date().getDay(); // 0=Sun..6=Sat
  const todayKey = JS_DAY_MAP[todayJs] ?? null;

  const academicYear = u.academicYear;
  const classSection = u.classSection;
  const specialization = isSpecialization(u.specialization) ? u.specialization : null;
  const scheduleSpecializationCondition = specialization
    ? or(isNull(scheduleEntry.specialization), eq(scheduleEntry.specialization, specialization))
    : isNull(scheduleEntry.specialization);

  // Every query below is independent of the others (none of them read a
  // result from a sibling) — run them concurrently instead of one round
  // trip after another.
  const [courseIds, announcementsRaw, todaySchedule, requestStatsRow, unreadRow] = await Promise.all([
    getMatchingCourseIdsForStudent({ academicYear, classSection, specialization }),
    listAnnouncementsForStudent({ id: u.id, academicYear, classSection, specialization }),
    todayKey && isAcademicYear(academicYear) && isClassSection(classSection)
      ? db
          .select({
            id: scheduleEntry.id,
            startTime: scheduleEntry.startTime,
            endTime: scheduleEntry.endTime,
            room: scheduleEntry.room,
            courseName: course.name,
          })
          .from(scheduleEntry)
          .leftJoin(course, eq(scheduleEntry.courseId, course.id))
          .where(
            and(
              eq(scheduleEntry.academicYear, academicYear),
              eq(scheduleEntry.classSection, classSection),
              eq(scheduleEntry.semester, CURRENT_SEMESTER),
              eq(scheduleEntry.dayOfWeek, todayKey),
              scheduleSpecializationCondition
            )
          )
      : Promise.resolve([]),
    // Conditional-aggregation count instead of loading every request row
    // just to tally them by status in JS.
    db
      .select({
        total: sql<number>`count(*)`,
        new: sql<number>`count(*) filter (where status = 'new')`,
        inProgress: sql<number>`count(*) filter (where status = 'in_progress')`,
        approved: sql<number>`count(*) filter (where status = 'approved')`,
        rejected: sql<number>`count(*) filter (where status = 'rejected')`,
      })
      .from(request)
      .where(eq(request.studentId, u.id)),
    db
      .select({ unread: sql<number>`count(*) filter (where read = 0)` })
      .from(notification)
      .where(eq(notification.userId, u.id)),
  ]);

  const announcements = announcementsRaw.slice(0, 3);

  // Upcoming assignments not yet submitted — filtered, ordered, and limited
  // in SQL (not loaded in full and sliced afterward), and the course name is
  // pulled via the same join instead of a second round-trip query.
  const upcomingAssignments =
    courseIds.length > 0
      ? (
          await db
            .select({
              id: assignment.id,
              title: assignment.title,
              dueDate: assignment.dueDate,
              courseName: course.name,
            })
            .from(assignment)
            .leftJoin(course, eq(assignment.courseId, course.id))
            .leftJoin(
              assignmentSubmission,
              and(
                eq(assignmentSubmission.assignmentId, assignment.id),
                eq(assignmentSubmission.studentId, u.id)
              )
            )
            .where(and(inArray(assignment.courseId, courseIds), isNull(assignmentSubmission.id)))
            .orderBy(asc(assignment.dueDate))
            .limit(3)
        ).map((a) => ({ ...a, courseName: a.courseName ?? "", dueDate: serializeDate(a.dueDate) }))
      : [];

  const statsRow = requestStatsRow[0];
  const requestStats = {
    total: Number(statsRow?.total ?? 0),
    new: Number(statsRow?.new ?? 0),
    inProgress: Number(statsRow?.inProgress ?? 0),
    approved: Number(statsRow?.approved ?? 0),
    rejected: Number(statsRow?.rejected ?? 0),
  };

  return NextResponse.json({
    courseCount: courseIds.length,
    announcements,
    todaySchedule,
    todayDayName: todayKey ? getArabicDayLabel(todayKey) : "",
    upcomingAssignments,
    requestStats,
    unreadCount: Number(unreadRow[0]?.unread ?? 0),
  });
}
