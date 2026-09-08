import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission, course, courseAssistant, user as userTable } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { claimUpload } from "@/lib/uploads-service";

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
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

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

  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Verify assistant is assigned to this course
  const [link] = await db
    .select({ id: courseAssistant.id })
    .from(courseAssistant)
    .where(and(eq(courseAssistant.courseId, a.courseId), eq(courseAssistant.assistantId, u.id)));
  if (!link) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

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
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const [a] = await db.select({ courseId: assignment.courseId }).from(assignment).where(eq(assignment.id, id));
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [link] = await db.select({ id: courseAssistant.id }).from(courseAssistant).where(and(eq(courseAssistant.courseId, a.courseId), eq(courseAssistant.assistantId, u.id)));
  if (!link) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { title, description, courseId, dueDate, fileUrl } = await req.json();

  // A client-supplied courseId must still be one this assistant is actually
  // assigned to — otherwise the assignment could be silently moved onto a
  // course the assistant has no relationship with.
  const targetCourseId = courseId || a.courseId;
  if (targetCourseId !== a.courseId) {
    const [targetLink] = await db.select({ id: courseAssistant.id }).from(courseAssistant).where(and(eq(courseAssistant.courseId, targetCourseId), eq(courseAssistant.assistantId, u.id)));
    if (!targetLink) return NextResponse.json({ error: "المادة المحددة غير صالحة" }, { status: 403 });
  }

  if (fileUrl) {
    const owns = await claimUpload(u.id, fileUrl, "assignment_prompt");
    if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });
  }

  await db.update(assignment).set({
    title,
    description: description || null,
    courseId: targetCourseId,
    dueDate: dueDate ? new Date(dueDate) : null,
    fileUrl: fileUrl || null,
    updatedAt: new Date(),
  }).where(eq(assignment.id, id));

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const [a] = await db.select({ courseId: assignment.courseId }).from(assignment).where(eq(assignment.id, id));
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [link] = await db.select({ id: courseAssistant.id }).from(courseAssistant).where(and(eq(courseAssistant.courseId, a.courseId), eq(courseAssistant.assistantId, u.id)));
  if (!link) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await db.delete(assignment).where(eq(assignment.id, id));
  return NextResponse.json({ ok: true });
}
