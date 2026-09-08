import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { ROLE_DASHBOARD_MAP, type UserRole } from "@/lib/roles";

/**
 * React's cache() memoizes this per request — the layout for a role segment
 * calls requireRole() once, and any page/nested Server Component further
 * down the tree that also needs the session (e.g. to call a *-service.ts
 * function directly instead of fetching its own API route) gets the
 * memoized result instead of a second auth.api.getSession() round trip
 * within the same request. Different requests each get a fresh call, so
 * nothing is cached across requests or users.
 */
const getCachedSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

/**
 * The single authoritative session + role check for a role's route
 * segment. Middleware only ever does a cheap, optimistic pre-check (see
 * middleware.ts) — this is the real gate: it always hits the database via
 * auth.api.getSession(), so it is correct even when the middleware's signed
 * cookie cache is stale, missing, or was bypassed entirely (e.g. a direct
 * request that never went through the matcher for some reason).
 *
 * Calling `headers()` here also makes Next.js treat the route as dynamic
 * automatically — no need for a blanket `export const dynamic =
 * "force-dynamic"` in every layout.
 */
export async function requireRole(role: UserRole): Promise<User> {
  const session = await getCachedSession();

  if (!session?.user) {
    redirect("/auth/student/login");
  }

  const user = session.user as User;
  if (user.role !== role) {
    redirect(ROLE_DASHBOARD_MAP[user.role as UserRole] ?? "/auth/student/login");
  }

  return user;
}
