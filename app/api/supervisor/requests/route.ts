import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { request, user as userTable } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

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
    .select({
      id: request.id,
      type: request.type,
      category: request.category,
      status: request.status,
      createdAt: request.createdAt,
      studentId: request.studentId,
      studentName: userTable.name,
    })
    .from(request)
    .leftJoin(userTable, eq(request.studentId, userTable.id))
    .where(eq(request.supervisorId, u.id))
    .orderBy(desc(request.createdAt));

  return NextResponse.json({
    requests: rows.map((r) => ({ ...r, createdAt: serializeDate(r.createdAt) })),
  });
}
