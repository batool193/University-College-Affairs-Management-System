import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { announcement, course, courseAssistant } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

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

  const announcements = await db
    .select()
    .from(announcement)
    .where(eq(announcement.authorId, u.id))
    .orderBy(desc(announcement.createdAt));

  const links = await db.select({ courseId: courseAssistant.courseId }).from(courseAssistant).where(eq(courseAssistant.assistantId, u.id));
  const courseIds = links.map((l) => l.courseId);
  const courses = courseIds.length > 0
    ? await db.select({ id: course.id, name: course.name }).from(course)
    : [];
  const courseMap: Record<string, string> = {};
  for (const c of courses) courseMap[c.id] = c.name;

  return NextResponse.json({
    announcements: announcements.map((a) => ({
      ...a,
      createdAt: serializeDate(a.createdAt),
      updatedAt: serializeDate(a.updatedAt),
      targetCourseName: a.targetCourseId ? (courseMap[a.targetCourseId] ?? null) : null,
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const { title, content, targetType, targetYear, targetSection, targetCourseId, targetSemester } = await req.json();
  if (!title || !content) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  const now = new Date();
  const id = randomUUID();
  await db.insert(announcement).values({
    id,
    title,
    content,
    authorId: u.id,
    authorRole: "assistant",
    targetType: targetType ?? "all",
    targetYear: targetYear || null,
    targetSection: targetSection || null,
    targetCourseId: targetCourseId || null,
    targetSemester: targetSemester || null,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, id });
}

