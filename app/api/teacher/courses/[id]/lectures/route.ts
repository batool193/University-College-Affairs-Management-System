import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, lecture } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { claimUpload } from "@/lib/uploads-service";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id: courseId } = await params;

  const [c] = await db
    .select({ id: course.id })
    .from(course)
    .where(and(eq(course.id, courseId), eq(course.teacherId, u.id)));
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { title, description, fileUrl } = await req.json();
  if (!title) return NextResponse.json({ error: "Title required" }, { status: 400 });

  if (fileUrl) {
    const owns = await claimUpload(u.id, fileUrl, "lecture");
    if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });
  }

  const now = new Date();
  const id = randomUUID();
  await db.insert(lecture).values({
    id,
    courseId,
    title,
    description: description || null,
    fileUrl: fileUrl || null,
    createdBy: u.id,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, id });
}
