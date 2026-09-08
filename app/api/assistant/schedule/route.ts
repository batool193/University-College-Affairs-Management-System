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
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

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
      courseName: course.name,
    })
    .from(scheduleEntry)
    .leftJoin(course, eq(scheduleEntry.courseId, course.id))
    .where(and(eq(scheduleEntry.assistantId, u.id), eq(scheduleEntry.semester, CURRENT_SEMESTER)));

  const sorted = rows.sort((a, b) => {
    const dd = (DAY_ORDER[normalizeDayOfWeek(a.dayOfWeek)] ?? 0) - (DAY_ORDER[normalizeDayOfWeek(b.dayOfWeek)] ?? 0);
    return dd !== 0 ? dd : a.startTime.localeCompare(b.startTime);
  });

  return NextResponse.json({
    entries: sorted.map((r) => ({
      ...r,
      dayOfWeek: normalizeDayOfWeek(r.dayOfWeek),
      dayName: getArabicDayLabel(r.dayOfWeek),
    })),
  });
}
