import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

function serializeDate(val: Date | number | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date((val as number) * 1000).toISOString();
}

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const role = url.searchParams.get("role") as "supervisor" | "teacher" | "assistant" | null;

  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      academicYear: user.academicYear,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(role ? eq(user.role, role) : undefined)
    .orderBy(desc(user.createdAt));

  const filtered = role ? rows : rows.filter((u) => u.role !== "student");

  return NextResponse.json({
    users: filtered.map((u) => ({ ...u, createdAt: serializeDate(u.createdAt) })),
  });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name, email, password, role, department, academicYear } = await req.json() as {
    name: string;
    email: string;
    password: string;
    role: "supervisor" | "teacher" | "assistant";
    department?: string;
    academicYear?: string;
  };

  if (!name?.trim() || !email?.trim() || !password || !role) {
    return NextResponse.json({ error: "الحقول المطلوبة مفقودة" }, { status: 400 });
  }

  if (password.length < 8) {
    return NextResponse.json({ error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" }, { status: 400 });
  }

  try {
    const result = await auth.api.signUpEmail({
      body: { name: name.trim(), email: email.trim(), password },
    });

    const createdUser = (result as unknown as { user: { id: string } }).user;
    if (!createdUser?.id) {
      return NextResponse.json({ error: "فشل إنشاء الحساب" }, { status: 500 });
    }

    const now = new Date();
    await db
      .update(user)
      .set({
        role,
        department: department ?? null,
        academicYear: academicYear ?? null,
        updatedAt: now,
      })
      .where(eq(user.id, createdUser.id));

    return NextResponse.json({ id: createdUser.id });
  } catch (e) {
    const msg = (e as { message?: string })?.message ?? "";
    if (msg.toLowerCase().includes("email") || msg.toLowerCase().includes("exist") || msg.toLowerCase().includes("unique")) {
      return NextResponse.json({ error: "البريد الإلكتروني مستخدم بالفعل" }, { status: 409 });
    }
    return NextResponse.json({ error: "حدث خطأ أثناء إنشاء الحساب" }, { status: 500 });
  }
}

