import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignment, assignmentSubmission } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { claimUpload } from "@/lib/uploads-service";
import { getMatchingCourseIdsForStudent } from "@/lib/audience";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id: assignmentId } = await params;

  const { fileUrl } = await req.json();
  if (!fileUrl) {
    return NextResponse.json({ error: "fileUrl is required" }, { status: 400 });
  }

  // The assignment must belong to one of this student's own courses —
  // previously any authenticated student could submit against any
  // assignmentId regardless of whether they were ever enrolled in it.
  const courseIds = await getMatchingCourseIdsForStudent({
    academicYear: u.academicYear,
    classSection: u.classSection,
    specialization: u.specialization,
  });
  const [a] = courseIds.length > 0
    ? await db.select({ id: assignment.id }).from(assignment).where(and(eq(assignment.id, assignmentId), inArray(assignment.courseId, courseIds)))
    : [];
  if (!a) return NextResponse.json({ error: "الوظيفة غير موجودة" }, { status: 404 });

  const owns = await claimUpload(u.id, fileUrl, "assignment_submission");
  if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });

  const now = new Date();

  // Upsert: check existing submission
  const [existing] = await db
    .select({ id: assignmentSubmission.id })
    .from(assignmentSubmission)
    .where(
      and(
        eq(assignmentSubmission.assignmentId, assignmentId),
        eq(assignmentSubmission.studentId, u.id)
      )
    );

  if (existing) {
    await db
      .update(assignmentSubmission)
      .set({ fileUrl, status: "submitted", submittedAt: now, updatedAt: now })
      .where(eq(assignmentSubmission.id, existing.id));
    return NextResponse.json({ ok: true, id: existing.id });
  }

  const newId = randomUUID();
  await db.insert(assignmentSubmission).values({
    id: newId,
    assignmentId,
    studentId: u.id,
    fileUrl,
    status: "submitted",
    submittedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, id: newId });
}
