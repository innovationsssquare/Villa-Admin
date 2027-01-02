import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyAdminAccessToken } from "@/lib/authEdgeToken";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("token")?.value;
  const verifiedPayload = token ? verifyAdminAccessToken(token) : null;

  const isAuthRoute = pathname === "/Signin" || pathname.startsWith("/Signin/");

  // If visiting an auth route with a valid verified admin session token, redirect to dashboard
  if (isAuthRoute) {
    if (verifiedPayload) {
      const dashboardUrl = new URL("/", request.url);
      return NextResponse.redirect(dashboardUrl);
    }
    const response = NextResponse.next();
    if (token) {
      response.cookies.delete("token");
    }
    return response;
  }

  // All other non-static, non-API routes are admin routes requiring a verified admin/superadmin JWT
  if (!verifiedPayload) {
    const loginUrl = new URL("/Signin", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("from", pathname);
    }
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete("token");
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api routes (/api/*) and cron (/cron)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - Asset & Loginasset folders
     * - firebase-messaging-sw.js (FCM background push service worker)
     * - favicon.ico and metadata files
     * - static image formats (.svg, .png, .jpg, .jpeg, .gif, .webp, .ico)
     */
    "/((?!api|cron|_next/static|_next/image|Asset|Loginasset|firebase-messaging-sw\\.js$|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
