import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { scheduleEntry, course, user as userTable } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

import { DAY_ORDER, normalizeDayOfWeek, getArabicDayLabel } from "@/lib/constants";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const yearFilter = url.searchParams.get("year");
  const sectionFilter = url.searchParams.get("section");
  const semesterFilter = url.searchParams.get("semester");

  const teacherAlias = userTable;

  const query = db
    .select({
      id: scheduleEntry.id,
      dayOfWeek: scheduleEntry.dayOfWeek,
      startTime: scheduleEntry.startTime,
      endTime: scheduleEntry.endTime,
      room: scheduleEntry.room,
      academicYear: scheduleEntry.academicYear,
      classSection: scheduleEntry.classSection,
      semester: scheduleEntry.semester,
      courseName: course.name,
      teacherName: teacherAlias.name,
    })
    .from(scheduleEntry)
    .leftJoin(course, eq(scheduleEntry.courseId, course.id))
    .leftJoin(teacherAlias, eq(scheduleEntry.teacherId, teacherAlias.id));

  const rows = await query;

  const filtered = rows.filter((r) => {
    if (yearFilter && r.academicYear !== yearFilter) return false;
    if (sectionFilter && r.classSection !== sectionFilter) return false;
    if (semesterFilter && r.semester !== semesterFilter) return false;
    return true;
  });

  const sorted = filtered.sort((a, b) => {
    const dayDiff =
      (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 0) -
      (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 0);
    if (dayDiff !== 0) return dayDiff;
    return a.startTime.localeCompare(b.startTime);
  });

  const schedule = sorted.map((r) => ({
    id: r.id,
    daySlug: normalizeDayOfWeek(r.dayOfWeek),
    day: getArabicDayLabel(r.dayOfWeek),
    course: r.courseName ?? "—",
    teacher: r.teacherName ?? "—",
    time: `${r.startTime}–${r.endTime}`,
    room: r.room ?? "—",
    academicYear: r.academicYear,
    classSection: r.classSection,
    semester: r.semester,
  }));

  const years = [...new Set(rows.map((r) => r.academicYear))].sort();
  const sections = [...new Set(rows.map((r) => r.classSection))].sort();

  return NextResponse.json({ schedule, years, sections });
}
