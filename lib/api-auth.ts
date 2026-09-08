import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import type { UserRole } from "@/lib/roles";

export type ApiAuthResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };

/**
 * The one check every API route needing a specific role should use instead
 * of repeating `if (!session?.user || (session.user as User).role !== "x")`
 * inline. Consolidates the exact same authentication + role check that was
 * previously duplicated near-identically across every route handler in the
 * app — same behavior, one place to get it right.
 *
 * Usage:
 *   const auth = await requireApiRole("teacher");
 *   if (!auth.ok) return auth.response;
 *   const u = auth.user;
 */
export async function requireApiRole(role: UserRole | UserRole[]): Promise<ApiAuthResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  const allowedRoles = Array.isArray(role) ? role : [role];

  if (!session?.user || !allowedRoles.includes((session.user as User).role as UserRole)) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  return { ok: true, user: session.user as User };
}

/** For routes any authenticated user may call, regardless of role. */
export async function requireApiSession(): Promise<ApiAuthResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { ok: true, user: session.user as User };
}
