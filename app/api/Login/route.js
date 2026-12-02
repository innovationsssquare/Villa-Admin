import crypto from "crypto";
import jwt from "jsonwebtoken";
import { escapeRegex } from "@/lib/utils";
import connectDB from "@/lib/dbConnect";
import Admin from "@/Model/Adminschema";

const verifyPassword = (password, storedPassword) => {
  if (!storedPassword || typeof password !== "string") return false;
  if (!storedPassword.includes(":")) {
    const a = Buffer.from(password, "utf8");
    const b = Buffer.from(storedPassword, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const [salt, hash] = storedPassword.split(":");
  if (!salt || !hash) return false;
  const testHash = crypto
    .pbkdf2Sync(password, salt, 1000, 64, "sha512")
    .toString("hex");
  const a = Buffer.from(hash, "utf8");
  const b = Buffer.from(testHash, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export async function POST(req) {
  try {
    const body = await req.json();
    const identifier = (body.identifier || body.email || body.username || "").trim();
    const password = body.password;

    if (!identifier || !password) {
      return Response.json(
        { success: false, error: "Username or email and password are required" },
        { status: 400 }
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

    if (!admin) {
      return Response.json(
        { success: false, error: "Invalid username/email or password" },
        { status: 401 }
      );
    }

    const isValid = verifyPassword(password, admin.password);
    if (!isValid) {
      return Response.json(
        { success: false, error: "Invalid username/email or password" },
        { status: 401 }
      );
    }

    const secret =
      process.env.JWT_SECRECT ||
      process.env.JWT_SECRET ||
      process.env.NEXTAUTH_SECRET;

    if (!secret) {
      console.error("JWT_SECRET or NEXTAUTH_SECRET is not configured on the admin server");
      return Response.json(
        { success: false, error: "Server authentication configuration error" },
        { status: 500 }
      );
    }

    const token = jwt.sign(
      {
        id: admin._id,
        _id: admin._id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.isSuperAdmin ? "superadmin" : "admin",
      },
      secret,
      { expiresIn: "7d" }
    );

    const adminData = admin.toObject ? admin.toObject() : { ...admin };
    delete adminData.password;

    return Response.json({
      success: true,
      message: "Admin login successful",
      token,
      admin: adminData,
    });
  } catch (error) {
    console.error("Login API error:", error);
    return Response.json(
      { success: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
