import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { announcement } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const rows = await db
    .select()
    .from(announcement)
    .where(eq(announcement.authorId, u.id))
    .orderBy(desc(announcement.createdAt));

  return NextResponse.json({
    announcements: rows.map((a) => ({ ...a, createdAt: serializeDate(a.createdAt) })),
  });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const { title, content, targetType, targetYear, targetSection, targetCourseId, targetSemester } =
    await req.json() as {
      title: string;
      content: string;
      targetType?: string;
      targetYear?: string | null;
      targetSection?: string | null;
      targetCourseId?: string | null;
      targetSemester?: string | null;
    };

  if (!title?.trim() || !content?.trim()) {
    return NextResponse.json({ error: "العنوان والمحتوى مطلوبان" }, { status: 400 });
  }

  const now = new Date();
  const id = randomUUID();

  await db.insert(announcement).values({
    id,
    title: title.trim(),
    content: content.trim(),
    authorId: u.id,
    authorRole: "supervisor",
    targetType: targetType ?? "all",
    targetYear: targetYear ?? null,
    targetSection: targetSection ?? null,
    targetCourseId: targetCourseId ?? null,
    targetSemester: targetSemester ?? null,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ id });
}

