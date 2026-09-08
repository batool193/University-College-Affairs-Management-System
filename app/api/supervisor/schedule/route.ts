import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { getSupervisorSchedule } from "@/lib/schedule-service";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  // A supervisor's academic year (and specialization, where applicable) is
  // their assigned scope, resolved only from the session — never from a
  // client-supplied query param. Only the class section and semester (both
  // of which a supervisor may legitimately browse across) are accepted as
  // filters.
  const url = new URL(req.url);
  const result = await getSupervisorSchedule(
    { academicYear: u.academicYear, specialization: u.specialization },
    { classSection: url.searchParams.get("section"), semester: url.searchParams.get("semester") }
  );

  return NextResponse.json(result);
}
