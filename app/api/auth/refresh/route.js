import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import connectDB from "@/lib/dbConnect";
import {
  ADMIN_REFRESH_COOKIE,
  applySessionCookies,
  clearSessionCookies,
  getAdminJwtSecret,
  rotateAdminRefreshSession,
} from "@/lib/authServer";

export async function POST() {
  try {
    if (!getAdminJwtSecret()) {
      return NextResponse.json(
        { success: false, error: "Server authentication configuration error" },
        { status: 500 }
      );
    }

    const cookieStore = await cookies();
    const rawRefreshToken = cookieStore.get(ADMIN_REFRESH_COOKIE)?.value;

    if (!rawRefreshToken) {
      const response = NextResponse.json(
        { success: false, error: "No refresh session found" },
        { status: 401 }
      );
      return clearSessionCookies(response);
    }

    await connectDB();
    const outcome = await rotateAdminRefreshSession(rawRefreshToken);

    if (!outcome?.session) {
      const response = NextResponse.json(
        { success: false, error: outcome?.error || "Session expired" },
        { status: outcome?.status || 401 }
      );
      return clearSessionCookies(response);
    }

    const response = NextResponse.json({
      success: true,
      token: outcome.session.accessToken,
      expiresIn: outcome.session.expiresIn,
      admin: outcome.session.admin,
    });

    return applySessionCookies(response, outcome.session);
  } catch (error) {
    console.error("Admin token refresh error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to refresh session" },
      { status: 500 }
    );
  }
}
