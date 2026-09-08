import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, courseAssistant, lecture, courseMaterial, courseReference } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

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

  // Verify assistant is assigned to this course
  const [link] = await db
    .select({ id: courseAssistant.id })
    .from(courseAssistant)
    .where(and(eq(courseAssistant.courseId, id), eq(courseAssistant.assistantId, u.id)));
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [c] = await db.select().from(course).where(eq(course.id, id));
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [lectures, materials, references] = await Promise.all([
    db.select().from(lecture).where(eq(lecture.courseId, id)),
    db.select().from(courseMaterial).where(eq(courseMaterial.courseId, id)),
    db.select().from(courseReference).where(eq(courseReference.courseId, id)),
  ]);

  return NextResponse.json({
    course: { ...c, createdAt: serializeDate(c.createdAt), updatedAt: serializeDate(c.updatedAt) },
    lectures: lectures.map((l) => ({ ...l, createdAt: serializeDate(l.createdAt), updatedAt: serializeDate(l.updatedAt) })),
    materials: materials.map((m) => ({ ...m, createdAt: serializeDate(m.createdAt) })),
    references: references.map((r) => ({ ...r, createdAt: serializeDate(r.createdAt) })),
  });
}
