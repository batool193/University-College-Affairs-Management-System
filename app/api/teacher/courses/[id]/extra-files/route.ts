import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, courseMaterial } from "@/lib/db/schema";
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

  const { title, fileUrl } = await req.json();
  if (!title || !fileUrl) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  const owns = await claimUpload(u.id, fileUrl, "material");
  if (!owns) return NextResponse.json({ error: "الملف المرفق غير صالح" }, { status: 403 });

  const now = new Date();
  const id = randomUUID();
  await db.insert(courseMaterial).values({
    id,
    courseId,
    title,
    fileUrl,
    createdBy: u.id,
    createdAt: now,
  });

  return NextResponse.json({ ok: true, id });
}
