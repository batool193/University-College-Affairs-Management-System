import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { createAnnouncement, listAnnouncementsForAuthor } from "@/lib/announcements-service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const announcements = await listAnnouncementsForAuthor({ id: u.id, role: "assistant" });
  return Response.json({ announcements });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "assistant") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const body = await req.json();
  const result = await createAnnouncement({ id: u.id, role: "assistant" }, body);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(result.data);
}
