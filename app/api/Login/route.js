import { NextResponse } from "next/server";
import { escapeRegex } from "@/lib/utils";
import connectDB from "@/lib/dbConnect";
import Admin from "@/Model/Adminschema";
import {
  applySessionCookies,
  checkAuthRateLimit,
  clearAuthFailures,
  extractClientIp,
  getAdminJwtSecret,
  hashAdminPassword,
  issueAdminSession,
  recordAuthFailure,
  verifyAdminPassword,
} from "@/lib/authServer";

export async function POST(req) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request payload" },
        { status: 400 }
      );
    }

    const identifier = String(
      body?.identifier || body?.email || body?.username || ""
    ).trim();
    const password = body?.password;
    const rememberMe = body?.rememberMe !== false;

    if (!identifier || typeof password !== "string" || !password) {
      return NextResponse.json(
        { success: false, error: "Username or email and password are required" },
        { status: 400 }
      );
    }

    if (!getAdminJwtSecret()) {
      console.error("JWT_SECRET or NEXTAUTH_SECRET is not configured on the admin server");
      return NextResponse.json(
        { success: false, error: "Server authentication configuration error" },
        { status: 500 }
      );
    }

    const clientIp = extractClientIp(req);
    const rateKey = `login:${clientIp}:${identifier.toLowerCase()}`;
    const rateCheck = checkAuthRateLimit(rateKey);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many failed login attempts. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    await connectDB();

    const safeIdentifier = escapeRegex(identifier);
    const admin = await Admin.findOne({
      $or: [
        { email: { $regex: new RegExp(`^${safeIdentifier}$`, "i") } },
        { fullName: { $regex: new RegExp(`^${safeIdentifier}$`, "i") } },
      ],
      deletedAt: null,
    });

    const passwordResult = admin
      ? verifyAdminPassword(password, admin.password)
      : { valid: false, needsUpgrade: false };

    if (!admin || !passwordResult.valid) {
      recordAuthFailure(rateKey);
      return NextResponse.json(
        { success: false, error: "Invalid username/email or password" },
        { status: 401 }
      );
    }

    clearAuthFailures(rateKey);

    if (passwordResult.needsUpgrade) {
      admin.password = hashAdminPassword(password);
      admin.updatedAt = new Date();
      await admin.save();
    }

    const session = await issueAdminSession({
      admin,
      authProvider: "password",
      rememberMe,
    });

    const response = NextResponse.json({
      success: true,
      message: "Admin login successful",
      token: session.accessToken,
      expiresIn: session.expiresIn,
      admin: session.admin,
    });

    return applySessionCookies(response, session);
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
