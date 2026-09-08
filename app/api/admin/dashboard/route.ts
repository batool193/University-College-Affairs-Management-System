import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { sql } from "drizzle-orm";
import { withPerf } from "@/lib/perf";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return withPerf("GET /api/admin/dashboard", async () => {
    // Conditional-aggregation count instead of loading every user row into
    // JS just to filter/count by role — one query, no rows returned besides
    // the four totals, and it scales with an index on user.role regardless
    // of how many users exist.
    const [row] = await db
      .select({
        students: sql<number>`count(*) filter (where role = 'student')`,
        teachers: sql<number>`count(*) filter (where role = 'teacher')`,
        supervisors: sql<number>`count(*) filter (where role = 'supervisor')`,
        assistants: sql<number>`count(*) filter (where role = 'assistant')`,
      })
      .from(user);

    const counts = {
      students: Number(row?.students ?? 0),
      teachers: Number(row?.teachers ?? 0),
      supervisors: Number(row?.supervisors ?? 0),
      assistants: Number(row?.assistants ?? 0),
    };

    return NextResponse.json({ counts });
  });
}
