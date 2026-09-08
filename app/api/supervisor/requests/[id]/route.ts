import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { getRequestForSupervisor, updateRequestStatus } from "@/lib/requests-service";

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

  const result = await getRequestForSupervisor(id, u.id);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ request: result.data });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;
  const { id } = await params;

  let body: { status?: unknown; notificationText?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const result = await updateRequestStatus({
    requestId: id,
    supervisorId: u.id,
    status: typeof body.status === "string" ? body.status : "",
    note: typeof body.notificationText === "string" ? body.notificationText : "",
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ ok: true, notified: result.data.notified });
}
