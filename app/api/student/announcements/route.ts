import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { listAnnouncementsForStudent } from "@/lib/announcements-service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const announcements = await listAnnouncementsForStudent({
    id: u.id,
    academicYear: u.academicYear,
    classSection: u.classSection,
    specialization: u.specialization,
  });

  return Response.json({ announcements });
}
