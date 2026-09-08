import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission, courseAssistant, notification } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id: assignmentId } = await params;

  const [a] = await db.select({ courseId: assignment.courseId, title: assignment.title }).from(assignment).where(eq(assignment.id, assignmentId));
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [link] = await db
    .select({ id: courseAssistant.id })
    .from(courseAssistant)
    .where(and(eq(courseAssistant.courseId, a.courseId), eq(courseAssistant.assistantId, u.id)));
  if (!link) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { grades } = await req.json() as { grades: { submissionId: string; grade: string; feedback?: string }[] };
  const now = new Date();
  const validGrades = grades.filter((g) => g.submissionId && g.grade !== undefined);
  if (validGrades.length === 0) return NextResponse.json({ ok: true });

  const submissionRows = await db
    .select({ id: assignmentSubmission.id, studentId: assignmentSubmission.studentId })
    .from(assignmentSubmission)
    .where(and(inArray(assignmentSubmission.id, validGrades.map((g) => g.submissionId)), eq(assignmentSubmission.assignmentId, assignmentId)));
  const studentIdBySubmission = new Map(submissionRows.map((r) => [r.id, r.studentId]));

  await db.transaction(async (tx) => {
    for (const g of validGrades) {
      await tx
        .update(assignmentSubmission)
        .set({ grade: g.grade, feedback: g.feedback || null, status: "graded", updatedAt: now })
        .where(and(eq(assignmentSubmission.id, g.submissionId), eq(assignmentSubmission.assignmentId, assignmentId)));
    }

    const notifiedStudentIds = validGrades
      .map((g) => studentIdBySubmission.get(g.submissionId))
      .filter((id): id is string => !!id);

    if (notifiedStudentIds.length > 0) {
      await tx.insert(notification).values(
        notifiedStudentIds.map((studentId) => ({
          id: randomUUID(),
          userId: studentId,
          title: "تم تصحيح وظيفتك",
          message: `تم تصحيح وظيفة "${a.title}"، يمكنك الاطلاع على الدرجة والملاحظات.`,
          type: "assignment_feedback" as const,
          read: false,
          relatedId: assignmentId,
          createdAt: now,
        }))
      );
    }
  });

  return NextResponse.json({ ok: true });
}
