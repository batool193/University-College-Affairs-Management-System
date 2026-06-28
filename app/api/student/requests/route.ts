import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { request, user as userTable } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "node:crypto";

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

  const rows = await db
    .select()
    .from(request)
    .where(eq(request.studentId, u.id))
    .orderBy(desc(request.createdAt));

  return NextResponse.json({
    requests: rows.map((r) => ({
      ...r,
      createdAt: serializeDate(r.createdAt),
      updatedAt: serializeDate(r.updatedAt),
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const body = await req.json();
  const { category, type, fields } = body;

  if (!category || !type || !fields) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // Find supervisor for the student's academic year
  let supervisorId: string | null = null;
  if (u.academicYear) {
    const [supervisor] = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(eq(userTable.role, "supervisor"))
      .limit(1);
    supervisorId = supervisor?.id ?? null;
  }

  const now = new Date();
  const id = randomUUID();

  await db.insert(request).values({
    id,
    studentId: u.id,
    supervisorId,
    category,
    type,
    fieldsJson: JSON.stringify(fields),
    status: "new",
    responseMessage: null,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, id });
}

