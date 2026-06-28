import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { scheduleEntry, course, user as userTable } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { CURRENT_SEMESTER, DAY_ORDER, normalizeDayOfWeek, getArabicDayLabel } from "@/lib/constants";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  if (!u.academicYear || !u.classSection) {
    return NextResponse.json({ entries: [] });
  }

  const entries = await db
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
        eq(scheduleEntry.academicYear, u.academicYear),
        eq(scheduleEntry.classSection, u.classSection),
        eq(scheduleEntry.semester, CURRENT_SEMESTER)
      )
    );

  const sorted = entries.sort(
    (a, b) =>
      (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 9) -
      (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 9) ||
      a.startTime.localeCompare(b.startTime)
  );

  return NextResponse.json({
    entries: sorted.map((e) => ({
      ...e,
      dayOfWeek: normalizeDayOfWeek(e.dayOfWeek),
      dayName: getArabicDayLabel(e.dayOfWeek),
    })),
  });
}
