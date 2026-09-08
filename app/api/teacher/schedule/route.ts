import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { scheduleEntry, course } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

import { CURRENT_SEMESTER, DAY_ORDER, normalizeDayOfWeek, getArabicDayLabel } from "@/lib/constants";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const entries = await db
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
    })
    .from(scheduleEntry)
    .leftJoin(course, eq(scheduleEntry.courseId, course.id))
    .where(and(eq(scheduleEntry.teacherId, u.id), eq(scheduleEntry.semester, CURRENT_SEMESTER)));

  entries.sort((a, b) => {
    const dayDiff =
      (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 9) -
      (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 9);
    return dayDiff !== 0 ? dayDiff : a.startTime.localeCompare(b.startTime);
  });

  return NextResponse.json({
    entries: entries.map((e) => ({
      ...e,
      dayOfWeek: normalizeDayOfWeek(e.dayOfWeek),
      dayName: getArabicDayLabel(e.dayOfWeek),
    })),
  });
}
