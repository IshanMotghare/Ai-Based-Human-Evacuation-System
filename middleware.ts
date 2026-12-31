import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getAdminSessionSecret } from "@/lib/security-config"

// Routes that are protected — only admin can access
const ADMIN_ROUTES = ["/"]

// Cookie set after admin logs in
const ADMIN_COOKIE = "admin_session"

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow API routes, static files, login pages, and mobile page through
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/mobile") ||
    pathname.startsWith("/login") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next()
  }

  // Protect dashboard root – only admin sessions allowed
  if (ADMIN_ROUTES.some((route) => pathname === route)) {
    const session = request.cookies.get(ADMIN_COOKIE)
    const sessionSecret = getAdminSessionSecret()
    if (!sessionSecret || !session || session.value !== sessionSecret) {
      const loginUrl = new URL("/admin/login", request.url)
      loginUrl.searchParams.set("from", pathname)
      return NextResponse.redirect(loginUrl)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
