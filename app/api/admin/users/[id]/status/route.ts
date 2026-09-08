import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { setManagedUserActive } from "@/lib/admin-users-service";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const { isActive } = (await req.json()) as { isActive?: unknown };
  if (typeof isActive !== "boolean") {
    return NextResponse.json({ error: "قيمة الحالة غير صالحة" }, { status: 400 });
  }

  const result = await setManagedUserActive({ id: (session.user as User).id }, id, isActive);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.data);
}
