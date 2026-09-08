import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { listCoursesForStudent } from "@/lib/courses-service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const courses = await listCoursesForStudent({
    academicYear: u.academicYear,
    classSection: u.classSection,
    specialization: u.specialization,
  });

  return NextResponse.json({ courses });
}
