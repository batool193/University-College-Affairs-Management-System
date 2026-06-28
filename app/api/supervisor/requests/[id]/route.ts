import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { request, notification, user as userTable } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";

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
    .select({
      id: request.id,
      type: request.type,
      category: request.category,
      status: request.status,
      fieldsJson: request.fieldsJson,
      responseMessage: request.responseMessage,
      createdAt: request.createdAt,
      studentId: request.studentId,
      studentName: userTable.name,
    })
    .from(request)
    .leftJoin(userTable, eq(request.studentId, userTable.id))
    .where(and(eq(request.id, id), eq(request.supervisorId, u.id)));

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let fields: Record<string, unknown> = {};
  try { fields = JSON.parse(row.fieldsJson); } catch { /* ignore */ }

  return NextResponse.json({
    request: { ...row, fields, createdAt: serializeDate(row.createdAt) },
  });
}

export async function PATCH(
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
    .select({ id: request.id, studentId: request.studentId })
    .from(request)
    .where(and(eq(request.id, id), eq(request.supervisorId, u.id)));

  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { status, notificationText } = await req.json() as {
    status: "approved" | "rejected" | "in_progress";
    notificationText: string;
  };

  const now = new Date();

  await db
    .update(request)
    .set({ status, responseMessage: notificationText, updatedAt: now })
    .where(eq(request.id, id));

  await db.insert(notification).values({
    id: randomUUID(),
    userId: existing.studentId,
    title: notificationText,
    message: notificationText,
    type: "request_update",
    read: false,
    relatedId: id,
    createdAt: now,
  });

  return NextResponse.json({ ok: true });
}
