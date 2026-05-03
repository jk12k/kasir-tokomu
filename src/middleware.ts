import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  canAccessRoute,
  findProtectedApiRoute,
  findProtectedPageRoute,
  isAccessRole,
  roleHome
} from "@/lib/route-access";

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
  const role = token?.role;

  if (!token || !isAccessRole(role)) {
    if (isApiRoute) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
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
    "/api/pos/:path*",
    "/api/orders/:path*",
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
