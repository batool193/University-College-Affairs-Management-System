import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { announcement, assignment, assignmentSubmission, course, scheduleEntry } from "@/lib/db/schema";
import { eq, inArray, desc, sql, and } from "drizzle-orm";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

import { getArabicDayLabel } from "@/lib/constants";

const JS_DAY_MAP: Record<number, "sunday" | "monday" | "tuesday" | "wednesday" | "thursday"> = {
  0: "sunday", 1: "monday", 2: "tuesday", 3: "wednesday", 4: "thursday",
};

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const courses = await db
    .select({ id: course.id, name: course.name })
    .from(course)
    .where(eq(course.teacherId, u.id));
  const courseIds = courses.map((c) => c.id);
  const courseMap: Record<string, string> = {};
  for (const c of courses) courseMap[c.id] = c.name;

  const announcements = await db
    .select({ id: announcement.id, title: announcement.title, createdAt: announcement.createdAt })
    .from(announcement)
    .where(eq(announcement.authorId, u.id))
    .orderBy(desc(announcement.createdAt))
    .limit(3);

  const todayKey = JS_DAY_MAP[new Date().getDay()] ?? null;
  const todaySchedule = todayKey
    ? await db
        .select({
          id: scheduleEntry.id,
          startTime: scheduleEntry.startTime,
          endTime: scheduleEntry.endTime,
          room: scheduleEntry.room,
          academicYear: scheduleEntry.academicYear,
          classSection: scheduleEntry.classSection,
          courseName: course.name,
        })
        .from(scheduleEntry)
        .leftJoin(course, eq(scheduleEntry.courseId, course.id))
        .where(and(eq(scheduleEntry.teacherId, u.id), eq(scheduleEntry.dayOfWeek, todayKey)))
    : [];

  let pendingSubmissions = 0;
  if (courseIds.length > 0) {
    const assignmentRows = await db
      .select({ id: assignment.id })
      .from(assignment)
      .where(inArray(assignment.courseId, courseIds));
    const assignmentIds = assignmentRows.map((a) => a.id);

    if (assignmentIds.length > 0) {
      const [row] = await db
        .select({ count: sql<number>`count(*)` })
        .from(assignmentSubmission)
        .where(inArray(assignmentSubmission.assignmentId, assignmentIds));
      pendingSubmissions = Number(row?.count ?? 0);
    }
  }

  const recentAssignments = courseIds.length > 0
    ? await db
        .select({ id: assignment.id, title: assignment.title, courseId: assignment.courseId, dueDate: assignment.dueDate })
        .from(assignment)
        .where(inArray(assignment.courseId, courseIds))
        .orderBy(desc(assignment.createdAt))
        .limit(3)
    : [];

  return NextResponse.json({
    courseCount: courses.length,
    announcements: announcements.map((a) => ({ ...a, createdAt: serializeDate(a.createdAt) })),
    todaySchedule,
    todayDayName: todayKey ? getArabicDayLabel(todayKey) : "",
    pendingSubmissions,
    recentAssignments: recentAssignments.map((a) => ({
      ...a,
      courseName: courseMap[a.courseId] ?? "",
      dueDate: serializeDate(a.dueDate),
    })),
  });
}
