import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { announcement } from "@/lib/db/schema";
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
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const [row] = await db
    .select()
    .from(announcement)
    .where(and(eq(announcement.id, id), eq(announcement.authorId, u.id)));

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ announcement: { ...row, createdAt: serializeDate(row.createdAt) } });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const [existing] = await db
    .select({ id: announcement.id })
    .from(announcement)
    .where(and(eq(announcement.id, id), eq(announcement.authorId, u.id)));

  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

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

  const now = new Date();

  await db
    .update(announcement)
    .set({
      title: title.trim(),
      content: content.trim(),
      targetType: targetType ?? "all",
      targetYear: targetYear ?? null,
      targetSection: targetSection ?? null,
      targetCourseId: targetCourseId ?? null,
      targetSemester: targetSemester ?? null,
      updatedAt: now,
    })
    .where(eq(announcement.id, id));

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  await db
    .delete(announcement)
    .where(and(eq(announcement.id, id), eq(announcement.authorId, u.id)));

  return NextResponse.json({ ok: true });
}
