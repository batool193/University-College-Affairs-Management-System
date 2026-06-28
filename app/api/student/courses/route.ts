import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, user as userTable, lecture } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { CURRENT_SEMESTER } from "@/lib/constants";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  if (!u.academicYear || !u.classSection) {
    return NextResponse.json({ courses: [] });
  }

  const courses = await db
    .select({
      id: course.id,
      name: course.name,
      code: course.code,
      teacherName: userTable.name,
    })
    .from(course)
    .leftJoin(userTable, eq(course.teacherId, userTable.id))
    .where(
      and(
        eq(course.academicYear, u.academicYear),
        eq(course.classSection, u.classSection),
        eq(course.semester, CURRENT_SEMESTER),
        eq(course.status, "active")
      )
    );

  const lectureCounts = await db
    .select({
      courseId: lecture.courseId,
      count: sql<number>`count(*)`,
    })
    .from(lecture)
    .groupBy(lecture.courseId);

  const countMap: Record<string, number> = {};
  for (const row of lectureCounts) countMap[row.courseId] = Number(row.count);

  return NextResponse.json({
    courses: courses.map((c) => ({ ...c, lectureCount: countMap[c.id] ?? 0 })),
  });
}
