import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { listRequestsForSupervisor } from "@/lib/requests-service";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "supervisor") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const url = new URL(req.url);
  const requests = await listRequestsForSupervisor(u.id, {
    status: url.searchParams.get("status"),
    type: url.searchParams.get("type"),
    from: url.searchParams.get("from"),
    to: url.searchParams.get("to"),
  });

  return Response.json({ requests });
}
