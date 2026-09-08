import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { deleteAnnouncement, getAnnouncementForAuthor, updateAnnouncement } from "@/lib/announcements-service";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const result = await getAnnouncementForAuthor({ id: u.id, role: "supervisor" }, id);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ announcement: result.data });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const body = await req.json();
  const result = await updateAnnouncement(
    { id: u.id, role: "supervisor", academicYear: u.academicYear, specialization: u.specialization },
    id,
    body
  );
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(result.data);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  const result = await deleteAnnouncement({ id: u.id, role: "supervisor" }, id);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(result.data);
}
