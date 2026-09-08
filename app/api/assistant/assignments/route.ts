import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission, course, courseAssistant, notification } from "@/lib/db/schema";
import { eq, inArray, sql, desc, and } from "drizzle-orm";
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
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const links = await db
    .select({ courseId: courseAssistant.courseId })
    .from(courseAssistant)
    .where(eq(courseAssistant.assistantId, u.id));
  if (links.length === 0) return NextResponse.json({ assignments: [] });

  const courseIds = links.map((l) => l.courseId);
  const courses = await db.select({ id: course.id, name: course.name }).from(course).where(inArray(course.id, courseIds));
  const courseMap: Record<string, string> = {};
  for (const c of courses) courseMap[c.id] = c.name;

  const assignments = await db
    .select({ id: assignment.id, title: assignment.title, courseId: assignment.courseId, dueDate: assignment.dueDate, createdAt: assignment.createdAt })
    .from(assignment)
    .where(inArray(assignment.courseId, courseIds))
    .orderBy(desc(assignment.createdAt));

  const submissionCounts = assignments.length > 0
    ? await db
        .select({ assignmentId: assignmentSubmission.assignmentId, count: sql<number>`count(*)` })
        .from(assignmentSubmission)
        .where(inArray(assignmentSubmission.assignmentId, assignments.map((a) => a.id)))
        .groupBy(assignmentSubmission.assignmentId)
    : [];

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
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const { title, description, courseId, dueDate, fileUrl } = await req.json();
  if (!title || !courseId) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  const [link] = await db
    .select({ id: courseAssistant.id })
    .from(courseAssistant)
    .where(and(eq(courseAssistant.courseId, courseId), eq(courseAssistant.assistantId, u.id)));
  if (!link) return NextResponse.json({ error: "غير مخول بإضافة وظائف لهذه المادة" }, { status: 403 });

  if (fileUrl) {
    const owns = await claimUpload(u.id, fileUrl, "assignment_prompt");
    if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });
  }

  const now = new Date();
  const id = randomUUID();
  const studentIds = await resolveStudentIdsForCourse(courseId);

  await db.transaction(async (tx) => {
    await tx.insert(assignment).values({
      id,
      courseId,
      title,
      description: description || null,
      dueDate: dueDate ? new Date(dueDate) : null,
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
