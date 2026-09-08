import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { createStudentRequest, listRequestsForStudent } from "@/lib/requests-service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const requests = await listRequestsForStudent(u.id);
  return Response.json({ requests });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "student") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  let body: { type?: unknown; fields?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  // Identity and academic scope always come from the authenticated user's
  // own database row — never from the request body — so a student cannot
  // spoof their student ID, name, year, specialization, or the supervisor
  // the request gets routed to.
  const result = await createStudentRequest(
    {
      id: u.id,
      academicYear: u.academicYear,
      classSection: u.classSection,
      specialization: u.specialization,
    },
    body
  );

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ ok: true, id: result.data.id }, { status: result.status });
}
