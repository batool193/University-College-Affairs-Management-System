import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  announcement,
  assignment,
  assignmentSubmission,
  course,
  notification,
  request,
  scheduleEntry,
  user as userTable,
} from "@/lib/db/schema";
import { eq, and, or, inArray, desc } from "drizzle-orm";
import { CURRENT_SEMESTER, getArabicDayLabel } from "@/lib/constants";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

const JS_DAY_MAP: Record<number, string> = {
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

  // Today's day key
  const todayJs = new Date().getDay(); // 0=Sun..6=Sat
  const todayKey = JS_DAY_MAP[todayJs] ?? null;

  // Get student's courses
  let courseIds: string[] = [];
  if (u.academicYear && u.classSection) {
    const courses = await db
      .select({ id: course.id })
      .from(course)
      .where(
        and(
          eq(course.academicYear, u.academicYear),
          eq(course.classSection, u.classSection),
          eq(course.semester, CURRENT_SEMESTER),
          eq(course.status, "active")
        )
      );
    courseIds = courses.map((c) => c.id);
  }

  // Recent announcements (up to 3)
  const annConditions = [
    eq(announcement.targetType, "all"),
    and(eq(announcement.targetType, "semester"), eq(announcement.targetSemester, CURRENT_SEMESTER)),
    u.academicYear
      ? and(eq(announcement.targetType, "year"), eq(announcement.targetYear, u.academicYear))
      : undefined,
    u.classSection
      ? and(eq(announcement.targetType, "section"), eq(announcement.targetSection, u.classSection))
      : undefined,
    courseIds.length > 0
      ? and(eq(announcement.targetType, "course"), inArray(announcement.targetCourseId, courseIds))
      : undefined,
  ].filter(Boolean) as Parameters<typeof or>;

  const announcements = await db
    .select({
      id: announcement.id,
      title: announcement.title,
      content: announcement.content,
      authorRole: announcement.authorRole,
      createdAt: announcement.createdAt,
      authorName: userTable.name,
    })
    .from(announcement)
    .leftJoin(userTable, eq(announcement.authorId, userTable.id))
    .where(or(...annConditions))
    .orderBy(desc(announcement.createdAt))
    .limit(3);

  // Today's schedule
  const todaySchedule = todayKey && u.academicYear && u.classSection
    ? await db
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
            eq(scheduleEntry.academicYear, u.academicYear),
            eq(scheduleEntry.classSection, u.classSection),
            eq(scheduleEntry.semester, CURRENT_SEMESTER),
            eq(scheduleEntry.dayOfWeek, todayKey)
          )
        )
    : [];

  // Upcoming assignments (not yet submitted)
  let upcomingAssignments: { id: string; title: string; courseName: string; dueDate: string | null }[] = [];
  if (courseIds.length > 0) {
    const assignments = await db
      .select({
        id: assignment.id,
        title: assignment.title,
        dueDate: assignment.dueDate,
        courseId: assignment.courseId,
        submissionId: assignmentSubmission.id,
      })
      .from(assignment)
      .leftJoin(
        assignmentSubmission,
        and(
          eq(assignmentSubmission.assignmentId, assignment.id),
          eq(assignmentSubmission.studentId, u.id)
        )
      )
      .where(inArray(assignment.courseId, courseIds));

    const courseNames: Record<string, string> = {};
    const courseRows = await db
      .select({ id: course.id, name: course.name })
      .from(course)
      .where(inArray(course.id, courseIds));
    for (const c of courseRows) courseNames[c.id] = c.name;

    upcomingAssignments = assignments
      .filter((a) => !a.submissionId)
      .slice(0, 3)
      .map((a) => ({
        id: a.id,
        title: a.title,
        courseName: courseNames[a.courseId] ?? "",
        dueDate: serializeDate(a.dueDate),
      }));
  }

  // Request stats
  const requests = await db
    .select({ status: request.status })
    .from(request)
    .where(eq(request.studentId, u.id));

  const requestStats = {
    total: requests.length,
    new: requests.filter((r) => r.status === "new").length,
    inProgress: requests.filter((r) => r.status === "in_progress").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };

  // Unread notifications count
  const allNotifications = await db
    .select({ read: notification.read })
    .from(notification)
    .where(eq(notification.userId, u.id));
  const unreadCount = allNotifications.filter((n) => !n.read).length;

  return NextResponse.json({
    announcements: announcements.map((a) => ({ ...a, createdAt: serializeDate(a.createdAt) })),
    todaySchedule,
    todayDayName: todayKey ? getArabicDayLabel(todayKey) : "",
    upcomingAssignments,
    requestStats,
    unreadCount,
  });
}
