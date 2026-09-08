import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { createManagedUser, isManagedRole, listUsersByRole } from "@/lib/admin-users-service";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const role = url.searchParams.get("role");
  if (!isManagedRole(role)) {
    return NextResponse.json({ error: "الدور غير صالح" }, { status: 400 });
  }

  const result = await listUsersByRole(role, {
    search: url.searchParams.get("search"),
    status: (url.searchParams.get("status") as "active" | "inactive" | null) ?? null,
    academicYear: url.searchParams.get("academicYear"),
    specialization: url.searchParams.get("specialization"),
    department: url.searchParams.get("department"),
    page: url.searchParams.get("page") ? Number(url.searchParams.get("page")) : undefined,
    pageSize: url.searchParams.get("pageSize") ? Number(url.searchParams.get("pageSize")) : undefined,
  });

  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const result = await createManagedUser({ id: (session.user as User).id }, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.data);
}
