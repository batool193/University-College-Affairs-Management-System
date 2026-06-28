import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allUsers = await db
    .select({ role: user.role })
    .from(user);

  const counts = {
    students: allUsers.filter((u) => u.role === "student").length,
    teachers: allUsers.filter((u) => u.role === "teacher").length,
    supervisors: allUsers.filter((u) => u.role === "supervisor").length,
    assistants: allUsers.filter((u) => u.role === "assistant").length,
  };

  return NextResponse.json({ counts });
}
