import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, lecture } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const courses = await db
    .select({
      id: course.id,
      name: course.name,
      code: course.code,
      academicYear: course.academicYear,
      classSection: course.classSection,
      semester: course.semester,
      status: course.status,
    })
    .from(course)
    .where(eq(course.teacherId, u.id));

  const lectureCounts = await db
    .select({ courseId: lecture.courseId, count: sql<number>`count(*)` })
    .from(lecture)
    .groupBy(lecture.courseId);

  const countMap: Record<string, number> = {};
  for (const lc of lectureCounts) countMap[lc.courseId] = Number(lc.count);

  return NextResponse.json({
    courses: courses.map((c) => ({ ...c, lectureCount: countMap[c.id] ?? 0 })),
  });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const { name, code, academicYear, classSection, semester } = await req.json();
  if (!name || !academicYear || !semester) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const now = new Date();
  const id = randomUUID();
  await db.insert(course).values({
    id,
    name,
    code: code || null,
    academicYear,
    classSection: classSection || null,
    semester,
    teacherId: u.id,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, id });
}

