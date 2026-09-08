import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission, course, user as userTable } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { claimUpload } from "@/lib/uploads-service";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

async function verifyOwnership(assignmentId: string, teacherId: string) {
  const [a] = await db
    .select({ id: assignment.id, courseId: assignment.courseId })
    .from(assignment)
    .where(eq(assignment.id, assignmentId));
  if (!a) return null;
  const [c] = await db
    .select({ id: course.id })
    .from(course)
    .where(and(eq(course.id, a.courseId), eq(course.teacherId, teacherId)));
  return c ? a : null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const owned = await verifyOwnership(id, u.id);
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [a] = await db
    .select({
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      fileUrl: assignment.fileUrl,
      courseId: assignment.courseId,
      createdAt: assignment.createdAt,
      courseName: course.name,
    })
    .from(assignment)
    .leftJoin(course, eq(assignment.courseId, course.id))
    .where(eq(assignment.id, id));

  const submissions = await db
    .select({
      id: assignmentSubmission.id,
      studentId: assignmentSubmission.studentId,
      fileUrl: assignmentSubmission.fileUrl,
      submittedAt: assignmentSubmission.submittedAt,
      grade: assignmentSubmission.grade,
      feedback: assignmentSubmission.feedback,
      status: assignmentSubmission.status,
      studentName: userTable.name,
      studentStudentId: userTable.studentId,
    })
    .from(assignmentSubmission)
    .leftJoin(userTable, eq(assignmentSubmission.studentId, userTable.id))
    .where(eq(assignmentSubmission.assignmentId, id));

  return NextResponse.json({
    assignment: { ...a, dueDate: serializeDate(a.dueDate), createdAt: serializeDate(a.createdAt) },
    submissions: submissions.map((s) => ({ ...s, submittedAt: serializeDate(s.submittedAt) })),
  });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const owned = await verifyOwnership(id, u.id);
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { title, description, courseId, dueDate, fileUrl } = await req.json();

  // A client-supplied courseId must still be one of THIS teacher's own
  // courses — otherwise a request could silently move the assignment onto
  // a course the teacher has no relationship with.
  const targetCourseId = courseId || owned.courseId;
  if (targetCourseId !== owned.courseId) {
    const [targetCourse] = await db.select({ id: course.id }).from(course).where(and(eq(course.id, targetCourseId), eq(course.teacherId, u.id)));
    if (!targetCourse) return NextResponse.json({ error: "المادة المحددة غير صالحة" }, { status: 403 });
  }

  if (fileUrl) {
    const owns = await claimUpload(u.id, fileUrl, "assignment_prompt");
    if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });
  }

  const now = new Date();
  const dueDateSec = dueDate ? new Date(dueDate) : null;

  await db
    .update(assignment)
    .set({ title, description: description || null, courseId: targetCourseId, dueDate: dueDateSec, fileUrl: fileUrl || null, updatedAt: now })
    .where(eq(assignment.id, id));

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const owned = await verifyOwnership(id, u.id);
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.delete(assignment).where(eq(assignment.id, id));
  return NextResponse.json({ ok: true });
}
