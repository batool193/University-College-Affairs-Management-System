import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission, course } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id: assignmentId } = await params;

  // Verify teacher owns this assignment's course
  const [a] = await db.select({ courseId: assignment.courseId }).from(assignment).where(eq(assignment.id, assignmentId));
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [c] = await db.select({ id: course.id }).from(course).where(and(eq(course.id, a.courseId), eq(course.teacherId, u.id)));
  if (!c) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // grades: Array<{ submissionId: string; grade: string; feedback?: string }>
  const { grades } = await req.json() as { grades: { submissionId: string; grade: string; feedback?: string }[] };
  const now = new Date();

  for (const g of grades) {
    if (!g.submissionId || g.grade === undefined) continue;
    await db
      .update(assignmentSubmission)
      .set({ grade: g.grade, feedback: g.feedback || null, status: "graded", updatedAt: now })
      .where(and(eq(assignmentSubmission.id, g.submissionId), eq(assignmentSubmission.assignmentId, assignmentId)));
  }

  return NextResponse.json({ ok: true });
}
