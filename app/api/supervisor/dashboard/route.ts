import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { announcement, request, user as userTable } from "@/lib/db/schema";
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

  const requests = await db
    .select({
      id: request.id,
      studentId: request.studentId,
      type: request.type,
      status: request.status,
      createdAt: request.createdAt,
      studentName: userTable.name,
    })
    .from(request)
    .leftJoin(userTable, eq(request.studentId, userTable.id))
    .where(eq(request.supervisorId, u.id))
    .orderBy(desc(request.createdAt))
    .limit(5);

  const allRequests = await db
    .select({ status: request.status })
    .from(request)
    .where(eq(request.supervisorId, u.id));

  const stats = {
    newRequests: allRequests.filter((r) => r.status === "new").length,
    inProgressRequests: allRequests.filter((r) => r.status === "in_progress").length,
    approvedRequests: allRequests.filter((r) => r.status === "approved").length,
    rejectedRequests: allRequests.filter((r) => r.status === "rejected").length,
  };

  const latestAnn = await db
    .select({ id: announcement.id, title: announcement.title, createdAt: announcement.createdAt })
    .from(announcement)
    .where(eq(announcement.authorId, u.id))
    .orderBy(desc(announcement.createdAt))
    .limit(1);

  return NextResponse.json({
    stats,
    latestRequests: requests.map((r) => ({ ...r, createdAt: serializeDate(r.createdAt) })),
    latestAnnouncement: latestAnn[0]
      ? { ...latestAnn[0], createdAt: serializeDate(latestAnn[0].createdAt) }
      : null,
  });
}
