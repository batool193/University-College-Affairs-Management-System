import { NextRequest, NextResponse } from "next/server";
import { betterFetch } from "@better-fetch/fetch";
import { PROTECTED_ROLE_ROUTES, ROLE_DASHBOARD_MAP, UserRole } from "@/lib/roles";

type SessionResponse = {
  session: { id: string; userId: string; expiresAt: string };
  user: { id: string; email: string; name: string; role: string };
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const matched = PROTECTED_ROLE_ROUTES.find(({ path }) =>
    pathname.startsWith(path)
  );

  if (!matched) return NextResponse.next();

  const { data: sessionData } = await betterFetch<SessionResponse>(
    "/api/auth/get-session",
    {
      baseURL: request.nextUrl.origin,
      headers: { cookie: request.headers.get("cookie") ?? "" },
    }
  );

  if (!sessionData) {
    const loginUrl = new URL("/auth/student/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const userRole = sessionData.user.role as UserRole;

  if (!matched.roles.includes(userRole)) {
    const dashboardPath =
      ROLE_DASHBOARD_MAP[userRole] ?? "/auth/student/login";
    return NextResponse.redirect(new URL(dashboardPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/student/:path*",
    "/teacher/:path*",
    "/supervisor/:path*",
    "/admin/:path*",
    "/assistant/:path*",
  ],
};
