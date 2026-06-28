import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { announcement, course, user as userTable } from "@/lib/db/schema";
import { eq, and, or, inArray, desc } from "drizzle-orm";
import { CURRENT_SEMESTER } from "@/lib/constants";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  let courseIds: string[] = [];
  if (u.academicYear && u.classSection) {
    const rows = await db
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
    courseIds = rows.map((r) => r.id);
  }

  const conditions = [
    eq(announcement.targetType, "all"),
    and(eq(announcement.targetType, "semester"), eq(announcement.targetSemester, CURRENT_SEMESTER)),
    u.academicYear
      ? and(eq(announcement.targetType, "year"), eq(announcement.targetYear, u.academicYear))
      : undefined,
    u.classSection
      ? and(eq(announcement.targetType, "section"), eq(announcement.targetSection, u.classSection))
      : undefined,
    courseIds.length > 0
      ? and(
          eq(announcement.targetType, "course"),
          inArray(announcement.targetCourseId, courseIds)
        )
      : undefined,
  ].filter(Boolean) as Parameters<typeof or>;

  const rows = await db
    .select({
      id: announcement.id,
      title: announcement.title,
      content: announcement.content,
      authorRole: announcement.authorRole,
      targetType: announcement.targetType,
      createdAt: announcement.createdAt,
      authorName: userTable.name,
    })
    .from(announcement)
    .leftJoin(userTable, eq(announcement.authorId, userTable.id))
    .where(or(...conditions))
    .orderBy(desc(announcement.createdAt))
    .limit(20);

  return NextResponse.json({
    announcements: rows.map((a) => ({ ...a, createdAt: serializeDate(a.createdAt) })),
  });
}
