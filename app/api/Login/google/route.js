import { NextResponse } from "next/server";
import { escapeRegex } from "@/lib/utils";
import connectDB from "@/lib/dbConnect";
import Admin from "@/Model/Adminschema";
import { verifyFirebaseIdToken } from "@/lib/firebaseAdmin";
import {
  applySessionCookies,
  checkAuthRateLimit,
  clearAuthFailures,
  extractClientIp,
  getAdminJwtSecret,
  getAllowedAdminEmails,
  issueAdminSession,
  recordAuthFailure,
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

    const idToken = body?.idToken;
    const rememberMe = body?.rememberMe !== false;

    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json(
        { success: false, error: "Google ID token is required" },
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
    const rateKey = `google-login:${clientIp}`;
    const rateCheck = checkAuthRateLimit(rateKey, { maxAttempts: 10 });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many authentication attempts. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    // 1. Verify token with Firebase Admin
    let decoded;
    try {
      decoded = await verifyFirebaseIdToken(idToken);
    } catch (tokenErr) {
      recordAuthFailure(rateKey);
      console.error("Token verification failed:", tokenErr);
      return NextResponse.json(
        {
          success: false,
          error: "Invalid or expired Google token",
        },
        { status: 401 }
      );
    }

    if (!decoded || !decoded.email) {
      recordAuthFailure(rateKey);
      return NextResponse.json(
        { success: false, error: "Invalid Google token payload (missing email)" },
        { status: 401 }
      );
    }

    // 2. Ensure email is verified by Google
    if (!decoded.email_verified) {
      recordAuthFailure(rateKey);
      return NextResponse.json(
        { success: false, error: "Google email address is not verified" },
        { status: 403 }
      );
    }

    const email = decoded.email.trim().toLowerCase();

    // 3. Strict Whitelist Verification from ALLOWED_ADMIN_EMAILS in .env
    const allowedEmails = getAllowedAdminEmails();
    if (allowedEmails.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Admin Google login is not configured on the server.",
        },
        { status: 403 }
      );
    }

    if (!allowedEmails.includes(email)) {
      recordAuthFailure(rateKey);
      return NextResponse.json(
        {
          success: false,
          error: `Access Denied: The Google account (${email}) is not authorized to access the Admin Console.`,
        },
        { status: 403 }
      );
    }

    clearAuthFailures(rateKey);

    // 4. Connect to MongoDB and find or sync Admin
    await connectDB();

    const safeEmail = escapeRegex(email);
    let admin = await Admin.findOne({
      $or: [
        { email: { $regex: new RegExp(`^${safeEmail}$`, "i") } },
        { firebaseUID: decoded.uid },
      ],
      deletedAt: null,
    });

    if (admin) {
      let isModified = false;
      if (!admin.firebaseUID) {
        admin.firebaseUID = decoded.uid;
        isModified = true;
      }
      if (decoded.picture && !admin.profilePic) {
        admin.profilePic = decoded.picture;
        isModified = true;
      }
      if (isModified) {
        await admin.save();
      }
    } else {
      // Auto-provision whitelisted admin record with least-privilege admin role
      admin = await Admin.create({
        firebaseUID: decoded.uid,
        fullName: decoded.name || email.split("@")[0],
        email,
        profilePic: decoded.picture || "",
        isSuperAdmin: false,
        permissions: [],
      });
    }

    // 5. Issue standard short-lived HS256 access token & rotating HttpOnly refresh cookie
    const session = await issueAdminSession({
      admin,
      authProvider: "google",
      rememberMe,
    });

    const response = NextResponse.json({
      success: true,
      message: "Google login successful",
      token: session.accessToken,
      expiresIn: session.expiresIn,
      admin: session.admin,
    });

    return applySessionCookies(response, session);
  } catch (error) {
    console.error("Google login API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
