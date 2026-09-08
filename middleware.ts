import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie, getCookieCache } from "better-auth/cookies";
import { PROTECTED_ROLE_ROUTES, ROLE_DASHBOARD_MAP, UserRole } from "@/lib/roles";

// Pages an already-authenticated user has no reason to see — sitting on
// them only invites confusion (e.g. re-registering while logged in).
// Forgot/reset-password are intentionally excluded: a logged-in user may
// still legitimately want to change their password via that flow.
const AUTH_ONLY_PATHS = ["/auth/student/login", "/auth/student/register"];

/**
 * Middleware only ever does a *fast-path* check, never the authoritative
 * one — no network request, no database access. Two tiers, from cheapest
 * to most informative:
 *
 *  1. getSessionCookie() — is there a session cookie at all? A plain
 *     presence check with no cryptographic verification. Good enough (and
 *     the ONLY thing we rely on) for "definitely logged out" — an unsigned,
 *     forged, or missing cookie can never be treated as an authorization
 *     decision here, it can only ever produce a redirect to login, which is
 *     no more sensitive than the page itself.
 *
 *  2. getCookieCache() — a HMAC/JWE-verified read of Better Auth's signed
 *     session-data cookie (see cookieCache in lib/auth.ts). This IS safe to
 *     read for the role field, because it's cryptographically signed with
 *     BETTER_AUTH_SECRET and cannot be forged or altered by the client. But
 *     the cache has its own short TTL (5 minutes) independent of the actual
 *     session lifetime, so a *miss* here does not mean "logged out" — it
 *     may just mean the cache slice expired while the session itself is
 *     still perfectly valid. So a cache miss is treated as "unknown, let it
 *     through" rather than "deny": every protected route's server layout
 *     (see app/{role}/layout.tsx) performs the real, authoritative
 *     session + role check via auth.api.getSession() and redirects there if
 *     it turns out to actually be invalid. Middleware here only ever saves
 *     that layout render for the *common* cases (no cookie at all, or a
 *     fresh verified cache showing the wrong role) — it never weakens the
 *     real check.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAuthOnlyPage = AUTH_ONLY_PATHS.some((path) => pathname.startsWith(path));
  const matched = PROTECTED_ROLE_ROUTES.find(({ path }) => pathname.startsWith(path));

  if (!isAuthOnlyPage && !matched) return NextResponse.next();

  const hasSessionCookie = getSessionCookie(request);

  if (isAuthOnlyPage) {
    if (!hasSessionCookie) return NextResponse.next();
    // Verified cache available → redirect immediately to save a render.
    // Cache miss → let the login/register page render; if they really are
    // logged in, the page itself redirects once the client session loads.
    const cached = await safeGetCookieCache(request);
    if (!cached?.user) return NextResponse.next();
    const userRole = cached.user.role as UserRole;
    const dashboardPath = ROLE_DASHBOARD_MAP[userRole] ?? "/student/dashboard";
    return NextResponse.redirect(new URL(dashboardPath, request.url));
  }

  if (!matched) return NextResponse.next();

  if (!hasSessionCookie) {
    const loginUrl = new URL("/auth/student/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const cached = await safeGetCookieCache(request);
  if (!cached?.user) {
    // Cookie present but cache stale/unreadable — not a security decision,
    // just deferring to the layout's authoritative check below.
    return NextResponse.next();
  }

  const userRole = cached.user.role as UserRole;
  if (!matched.roles.includes(userRole)) {
    const dashboardPath = ROLE_DASHBOARD_MAP[userRole] ?? "/auth/student/login";
    return NextResponse.redirect(new URL(dashboardPath, request.url));
  }

  return NextResponse.next();
}

async function safeGetCookieCache(request: NextRequest) {
  try {
    return await getCookieCache(request, { secret: process.env.BETTER_AUTH_SECRET });
  } catch {
    // Missing/rotated secret, corrupt cookie, etc. — never let a cache
    // decode failure become a hard denial; the layout still gates access.
    return null;
  }
}

export const config = {
  matcher: [
    "/student/:path*",
    "/teacher/:path*",
    "/supervisor/:path*",
    "/admin/:path*",
    "/assistant/:path*",
    "/auth/student/login",
    "/auth/student/register/:path*",
  ],
};
