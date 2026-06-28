import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  course,
  user as userTable,
  lecture,
  courseMaterial,
  courseReference,
} from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { CURRENT_SEMESTER } from "@/lib/constants";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const [courseRow] = await db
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
        eq(course.id, id),
        eq(course.academicYear, u.academicYear ?? ""),
        eq(course.classSection, u.classSection ?? ""),
        eq(course.semester, CURRENT_SEMESTER)
      )
    );

  if (!courseRow) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const lectures = await db
    .select()
    .from(lecture)
    .where(eq(lecture.courseId, id));

  const materials = await db
    .select()
    .from(courseMaterial)
    .where(eq(courseMaterial.courseId, id));

  const references = await db
    .select()
    .from(courseReference)
    .where(eq(courseReference.courseId, id));

  return NextResponse.json({
    course: courseRow,
    lectures: lectures.map((l) => ({ ...l, createdAt: serializeDate(l.createdAt) })),
    materials: materials.map((m) => ({ ...m, createdAt: serializeDate(m.createdAt) })),
    references: references.map((r) => ({ ...r, createdAt: serializeDate(r.createdAt) })),
  });
}
