import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { listScheduleEntries } from "@/lib/schedule-service";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const entries = await listScheduleEntries({
    academicYear: url.searchParams.get("academicYear"),
    semester: url.searchParams.get("semester"),
    classSection: url.searchParams.get("classSection"),
    specialization: url.searchParams.get("specialization"),
  });

  return NextResponse.json({ entries });
}
