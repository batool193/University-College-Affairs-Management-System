import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, courseAssistant, lecture, user as userTable } from "@/lib/db/schema";
import { eq, sql, inArray } from "drizzle-orm";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  // Fetch course links for this assistant
  const links = await db
    .select({ courseId: courseAssistant.courseId })
    .from(courseAssistant)
    .where(eq(courseAssistant.assistantId, u.id));

  if (links.length === 0) {
    return NextResponse.json({ courses: [] });
  }

  const courseIds = links.map((l) => l.courseId);

  // Fetch courses separately to avoid name column collision with user join
  const courses = await db
    .select({
      id: course.id,
      name: course.name,
      code: course.code,
      academicYear: course.academicYear,
      classSection: course.classSection,
      specialization: course.specialization,
      semester: course.semester,
      status: course.status,
      teacherId: course.teacherId,
    })
    .from(course)
    .where(inArray(course.id, courseIds));

  // Fetch teacher names separately
  const teacherIds = [...new Set(courses.map((c) => c.teacherId))];
  const teachers = teacherIds.length > 0
    ? await db
        .select({ id: userTable.id, name: userTable.name })
        .from(userTable)
        .where(inArray(userTable.id, teacherIds))
    : [];
  const teacherMap: Record<string, string> = {};
  for (const t of teachers) teacherMap[t.id] = t.name;

  // Fetch lecture counts
  const lectureCounts = await db
    .select({ courseId: lecture.courseId, count: sql<number>`count(*)` })
    .from(lecture)
    .where(inArray(lecture.courseId, courseIds))
    .groupBy(lecture.courseId);

  const countMap: Record<string, number> = {};
  for (const lc of lectureCounts) countMap[lc.courseId] = Number(lc.count);

  return NextResponse.json({
    courses: courses.map((c) => ({
      ...c,
      teacherName: teacherMap[c.teacherId] ?? null,
      lectureCount: countMap[c.id] ?? 0,
    })),
  });
}
