import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  canAccessRoute,
  findProtectedApiRoute,
  findProtectedPageRoute,
  isAccessRole,
  roleHome
} from "@/lib/route-access";
import { isInternalSessionExpired, SESSION_EXPIRED_MESSAGE } from "@/lib/internal-session";
import {
  getTwoFactorGateState,
  TWO_FACTOR_SETUP_REQUIRED_MESSAGE,
  TWO_FACTOR_VERIFICATION_REQUIRED_MESSAGE
} from "@/lib/two-factor-status";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isApiRoute = pathname.startsWith("/api/");
  const matchedRoute = isApiRoute ? findProtectedApiRoute(pathname) : findProtectedPageRoute(pathname);

  if (!matchedRoute) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  });

  if (!token) {
    if (isApiRoute) {
      return NextResponse.json({ message: SESSION_EXPIRED_MESSAGE }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (token.sessionExpired === true || isInternalSessionExpired(token.sessionExpiresAt)) {
    if (isApiRoute) {
      return NextResponse.json({ message: SESSION_EXPIRED_MESSAGE }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    loginUrl.searchParams.set("expired", "1");
    return NextResponse.redirect(loginUrl);
  }

  const role = token.role;

  if (!isAccessRole(role)) {
    if (isApiRoute) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  const twoFactorState = getTwoFactorGateState(token);
  if (twoFactorState !== "ready") {
    if (isApiRoute) {
      return NextResponse.json(
        {
          message:
            twoFactorState === "setup-required"
              ? TWO_FACTOR_SETUP_REQUIRED_MESSAGE
              : TWO_FACTOR_VERIFICATION_REQUIRED_MESSAGE
        },
        { status: 403 }
      );
    }

    const twoFactorUrl = new URL(twoFactorState === "setup-required" ? "/login/2fa/setup" : "/login/2fa", request.url);
    twoFactorUrl.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(twoFactorUrl);
  }

  if (!canAccessRoute(role, matchedRoute)) {
    if (isApiRoute) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const forbiddenUrl = new URL("/forbidden", request.url);
    forbiddenUrl.searchParams.set("from", pathname);
    forbiddenUrl.searchParams.set("home", roleHome[role]);
    return NextResponse.redirect(forbiddenUrl);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-poskasir-pathname", pathname);
  requestHeaders.set("x-poskasir-callback-url", `${request.nextUrl.pathname}${request.nextUrl.search}`);

  return NextResponse.next({
    request: {
      headers: requestHeaders
    }
  });
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/pos/:path*",
    "/orders/:path*",
    "/kitchen/:path*",
    "/members/:path*",
    "/products/:path*",
    "/inventory/:path*",
    "/tables/:path*",
    "/reports/:path*",
    "/audit-logs/:path*",
    "/staff/:path*",
    "/settings/:path*",
    "/subscription/:path*",
    "/transactions/:path*",
    "/api/dashboard/:path*",
    "/api/attendance/:path*",
    "/api/pos/:path*",
    "/api/orders/:path*",
    "/api/members/:path*",
    "/api/products/:path*",
    "/api/inventory/:path*",
    "/api/tables/:path*",
    "/api/staff/:path*",
    "/api/settings/:path*",
    "/api/reports/:path*",
    "/api/transactions/:path*",
    "/api/audit-logs/:path*",
    "/api/outlets/current/:path*",
    "/api/subscription/:path*",
    "/api/export/:path*"
  ]
};
