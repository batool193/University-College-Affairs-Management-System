import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission, course, notification } from "@/lib/db/schema";
import { eq, and, inArray, sql, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { claimUpload } from "@/lib/uploads-service";
import { resolveStudentIdsForCourse } from "@/lib/audience";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const courses = await db.select({ id: course.id, name: course.name }).from(course).where(eq(course.teacherId, u.id));
  if (courses.length === 0) return NextResponse.json({ assignments: [] });

  const courseIds = courses.map((c) => c.id);
  const courseMap: Record<string, string> = {};
  for (const c of courses) courseMap[c.id] = c.name;

  const assignments = await db
    .select({ id: assignment.id, title: assignment.title, courseId: assignment.courseId, dueDate: assignment.dueDate, createdAt: assignment.createdAt })
    .from(assignment)
    .where(inArray(assignment.courseId, courseIds))
    .orderBy(desc(assignment.createdAt));

  const submissionCounts = await db
    .select({ assignmentId: assignmentSubmission.assignmentId, count: sql<number>`count(*)` })
    .from(assignmentSubmission)
    .where(inArray(assignmentSubmission.assignmentId, assignments.map((a) => a.id)))
    .groupBy(assignmentSubmission.assignmentId);

  const countMap: Record<string, number> = {};
  for (const sc of submissionCounts) countMap[sc.assignmentId] = Number(sc.count);

  return NextResponse.json({
    assignments: assignments.map((a) => ({
      ...a,
      courseName: courseMap[a.courseId] ?? "",
      dueDate: serializeDate(a.dueDate),
      createdAt: serializeDate(a.createdAt),
      submissionCount: countMap[a.id] ?? 0,
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const { title, description, courseId, dueDate, fileUrl } = await req.json();
  if (!title || !courseId) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  // Must be this teacher's own course — previously matched on courseId
  // alone, letting any teacher create assignments for any course.
  const [c] = await db.select({ id: course.id }).from(course).where(and(eq(course.id, courseId), eq(course.teacherId, u.id)));
  if (!c) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  if (fileUrl) {
    const owns = await claimUpload(u.id, fileUrl, "assignment_prompt");
    if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });
  }

  const now = new Date();
  const id = randomUUID();
  const dueDateSec = dueDate ? new Date(dueDate) : null;

  const studentIds = await resolveStudentIdsForCourse(courseId);

  await db.transaction(async (tx) => {
    await tx.insert(assignment).values({
      id,
      courseId,
      title,
      description: description || null,
      dueDate: dueDateSec,
      fileUrl: fileUrl || null,
      createdBy: u.id,
      createdAt: now,
      updatedAt: now,
    });

    if (studentIds.length > 0) {
      await tx.insert(notification).values(
        studentIds.map((studentId) => ({
          id: randomUUID(),
          userId: studentId,
          title: "وظيفة جديدة",
          message: `تمت إضافة وظيفة جديدة: ${title}`,
          type: "new_assignment" as const,
          read: false,
          relatedId: id,
          createdAt: now,
        }))
      );
    }
  });

  return NextResponse.json({ ok: true, id });
}

