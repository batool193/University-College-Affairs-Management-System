import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assignment,
  assignmentSubmission,
  course,
} from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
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

  if (!u.academicYear || !u.classSection) {
    return NextResponse.json({ assignments: [] });
  }

  const courses = await db
    .select({ id: course.id, name: course.name })
    .from(course)
    .where(
      and(
        eq(course.academicYear, u.academicYear),
        eq(course.classSection, u.classSection),
        eq(course.semester, CURRENT_SEMESTER),
        eq(course.status, "active")
      )
    );

  if (courses.length === 0) {
    return NextResponse.json({ assignments: [] });
  }

  const courseIds = courses.map((c) => c.id);
  const courseMap: Record<string, string> = {};
  for (const c of courses) courseMap[c.id] = c.name;

  const assignments = await db
    .select({
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      courseId: assignment.courseId,
      fileUrl: assignment.fileUrl,
      submissionId: assignmentSubmission.id,
      submissionStatus: assignmentSubmission.status,
      submissionFileUrl: assignmentSubmission.fileUrl,
      grade: assignmentSubmission.grade,
      feedback: assignmentSubmission.feedback,
      submittedAt: assignmentSubmission.submittedAt,
    })
    .from(assignment)
    .leftJoin(
      assignmentSubmission,
      and(
        eq(assignmentSubmission.assignmentId, assignment.id),
        eq(assignmentSubmission.studentId, u.id)
      )
    )
    .where(inArray(assignment.courseId, courseIds));

  return NextResponse.json({
    assignments: assignments.map((a) => ({
      ...a,
      courseName: courseMap[a.courseId] ?? "",
      dueDate: serializeDate(a.dueDate),
      submittedAt: serializeDate(a.submittedAt),
    })),
  });
}
