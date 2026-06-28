import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, courseAssistant, user } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";

async function getCourse(courseId: string, teacherId: string) {
  const [c] = await db
    .select({ id: course.id })
    .from(course)
    .where(and(eq(course.id, courseId), eq(course.teacherId, teacherId)));
  return c ?? null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const u = session.user as User;

  if (!await getCourse(id, u.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rows = await db
    .select({ id: courseAssistant.id, assistantId: user.id, name: user.name, email: user.email })
    .from(courseAssistant)
    .leftJoin(user, eq(courseAssistant.assistantId, user.id))
    .where(eq(courseAssistant.courseId, id));

  return NextResponse.json({ assistants: rows });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const u = session.user as User;

  if (!await getCourse(id, u.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { email } = await req.json() as { email: string };
  if (!email?.trim()) {
    return NextResponse.json({ error: "البريد الإلكتروني مطلوب" }, { status: 400 });
  }

  const [assistant] = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(and(eq(user.email, email.trim()), eq(user.role, "assistant")));

  if (!assistant) {
    return NextResponse.json({ error: "لا يوجد معيد بهذا البريد الإلكتروني" }, { status: 404 });
  }

  const existing = await db
    .select({ id: courseAssistant.id })
    .from(courseAssistant)
    .where(and(eq(courseAssistant.courseId, id), eq(courseAssistant.assistantId, assistant.id)));

  if (existing.length > 0) {
    return NextResponse.json({ error: "هذا المعيد مسند للمادة بالفعل" }, { status: 409 });
  }

  const now = new Date();
  await db.insert(courseAssistant).values({
    id: randomUUID(),
    courseId: id,
    assistantId: assistant.id,
    createdAt: now,
  });

  return NextResponse.json({ ok: true, name: assistant.name });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const u = session.user as User;

  if (!await getCourse(id, u.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { linkId } = await req.json() as { linkId: string };
  if (!linkId) return NextResponse.json({ error: "Missing linkId" }, { status: 400 });

  await db
    .delete(courseAssistant)
    .where(and(eq(courseAssistant.id, linkId), eq(courseAssistant.courseId, id)));

  return NextResponse.json({ ok: true });
}
