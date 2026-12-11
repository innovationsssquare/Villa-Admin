import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import connectDB from "@/lib/dbConnect";
import {
  ADMIN_REFRESH_COOKIE,
  clearSessionCookies,
  revokeAdminSession,
} from "@/lib/authServer";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const rawRefreshToken = cookieStore.get(ADMIN_REFRESH_COOKIE)?.value;

    if (rawRefreshToken) {
      await connectDB();
      await revokeAdminSession(rawRefreshToken);
    }
  } catch (error) {
    console.warn("Admin logout revocation warning:", error?.message || error);
  }

  const response = NextResponse.json({
    success: true,
    message: "Signed out successfully",
  });
  return clearSessionCookies(response);
}
