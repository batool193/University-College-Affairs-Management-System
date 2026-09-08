import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, user as userTable } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { isAcademicYear, isSemester, isClassSection } from "@/lib/academic";
import { generateSchedule, publishSchedule, type PublishEntryInput } from "@/lib/schedule-service";

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const save = url.searchParams.get("save") === "true";

  const body = (await req.json()) as {
    academicYear: string;
    semester: string;
    classSection: string;
    courseIds?: string[];
    entries?: PublishEntryInput[];
  };

  const { academicYear, semester, classSection } = body;
  if (!isAcademicYear(academicYear) || !isSemester(semester) || !isClassSection(classSection)) {
    return NextResponse.json({ error: "academicYear, semester, classSection غير صالحة" }, { status: 400 });
  }

  if (save) {
    if (!body.entries?.length) {
      return NextResponse.json({ error: "لا توجد حصص لنشرها — يرجى توليد البرنامج أولاً" }, { status: 400 });
    }
    const result = await publishSchedule(
      { id: (session.user as User).id },
      { academicYear, semester, classSection, entries: body.entries }
    );
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ saved: true, ...result.data });
  }

  const result = await generateSchedule({ academicYear, semester, classSection, courseIds: body.courseIds });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  const involvedIds = [
    ...new Set([
      ...result.data.entries.map((e) => e.teacherId),
      ...(result.data.entries.map((e) => e.assistantId).filter(Boolean) as string[]),
    ]),
  ];
  const nameMap: Record<string, string> = {};
  if (involvedIds.length > 0) {
    const rows = await db.select({ id: userTable.id, name: userTable.name }).from(userTable).where(inArray(userTable.id, involvedIds));
    for (const r of rows) nameMap[r.id] = r.name;
  }

  return NextResponse.json({
    entries: result.data.entries.map((e) => ({
      ...e,
      teacherName: nameMap[e.teacherId] ?? e.teacherId,
      assistantName: e.assistantId ? nameMap[e.assistantId] ?? e.assistantId : null,
    })),
    unscheduled: result.data.unscheduled,
    saved: false,
  });
}

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const academicYear = url.searchParams.get("academicYear");
  const semester = url.searchParams.get("semester");
  const classSection = url.searchParams.get("classSection");

  if (!academicYear && !semester && !classSection) {
    const all = await db
      .select({
        academicYear: course.academicYear,
        semester: course.semester,
        classSection: course.classSection,
      })
      .from(course)
      .where(eq(course.status, "active"));

    const years = [...new Set(all.map((r) => r.academicYear))].sort();
    const semesters = [...new Set(all.map((r) => r.semester))].sort();
    const sections = [...new Set(all.map((r) => r.classSection).filter(Boolean))].sort() as string[];

    return NextResponse.json({ years, semesters, sections });
  }

  if (!isAcademicYear(academicYear) || !isSemester(semester) || !isClassSection(classSection)) {
    return NextResponse.json({ courses: [] });
  }

  const courses = await db
    .select({ id: course.id, name: course.name, code: course.code, teacherId: course.teacherId })
    .from(course)
    .where(
      and(
        eq(course.academicYear, academicYear),
        eq(course.semester, semester),
        eq(course.classSection, classSection),
        eq(course.status, "active")
      )
    );

  return NextResponse.json({ courses });
}
