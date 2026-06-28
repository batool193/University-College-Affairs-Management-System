import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignmentSubmission } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "node:crypto";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id: assignmentId } = await params;

  const { fileUrl } = await req.json();
  if (!fileUrl) {
    return NextResponse.json({ error: "fileUrl is required" }, { status: 400 });
  }

  const now = new Date();

  // Upsert: check existing submission
  const [existing] = await db
    .select({ id: assignmentSubmission.id })
    .from(assignmentSubmission)
    .where(
      and(
        eq(assignmentSubmission.assignmentId, assignmentId),
        eq(assignmentSubmission.studentId, u.id)
      )
    );

  if (existing) {
    await db
      .update(assignmentSubmission)
      .set({ fileUrl, status: "submitted", submittedAt: new Date(now * 1000), updatedAt: new Date(now * 1000) })
      .where(eq(assignmentSubmission.id, existing.id));
    return NextResponse.json({ ok: true, id: existing.id });
  }

  const newId = randomUUID();
  await db.insert(assignmentSubmission).values({
    id: newId,
    assignmentId,
    studentId: u.id,
    fileUrl,
    status: "submitted",
    submittedAt: new Date(now * 1000),
    createdAt: new Date(now * 1000),
    updatedAt: new Date(now * 1000),
  });

  return NextResponse.json({ ok: true, id: newId });
}
