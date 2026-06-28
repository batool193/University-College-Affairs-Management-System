import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const [row] = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, academicYear: user.academicYear })
    .from(user)
    .where(eq(user.id, id));

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ user: row });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const [existing] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, id));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (existing.role === "admin") {
    return NextResponse.json({ error: "لا يمكن تعديل حساب المدير" }, { status: 403 });
  }

  const { name, email, department, academicYear } = await req.json() as {
    name: string;
    email: string;
    department?: string;
    academicYear?: string;
  };

  const now = new Date();

  try {
    await db
      .update(user)
      .set({
        name: name?.trim() ?? existing.role,
        email: email?.trim(),
        department: department ?? null,
        academicYear: academicYear ?? null,
        updatedAt: now,
      })
      .where(eq(user.id, id));

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "البريد الإلكتروني مستخدم بالفعل" }, { status: 409 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const [existing] = await db.select({ role: user.role }).from(user).where(eq(user.id, id));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (existing.role === "admin") {
    return NextResponse.json({ error: "لا يمكن حذف حساب المدير" }, { status: 403 });
  }

  await db.delete(user).where(eq(user.id, id));
  return NextResponse.json({ ok: true });
}
