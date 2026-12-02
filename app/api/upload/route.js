// app/api/upload/route.js
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import cloudinary from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const ALLOWED_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const MAX_DATA_URL_LENGTH = 10_000_000;

export async function POST(req) {
  try {
    const secret =
      process.env.JWT_SECRECT ||
      process.env.JWT_SECRET ||
      process.env.NEXTAUTH_SECRET;

    if (!secret) {
      console.error("JWT secret is not configured on the admin server");
      return Response.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get("authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
    const cookieStore = await cookies();
    const token = bearerToken || cookieStore.get("token")?.value;

    if (!token) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch {
      return Response.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }

    if (decoded?.role !== "admin" && decoded?.role !== "superadmin") {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const { file } = await req.json(); // base64 string
    if (!file || typeof file !== "string") {
      return Response.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.length > MAX_DATA_URL_LENGTH) {
      return Response.json(
        { error: "File exceeds maximum allowed size" },
        { status: 413 }
      );
    }

    const normalizedFile = file.replace(/\s+/g, "");
    if (!ALLOWED_IMAGE_DATA_URL_RE.test(normalizedFile)) {
      return Response.json(
        { error: "Unsupported image format" },
        { status: 400 }
      );
    }

    const result = await cloudinary.uploader.upload(normalizedFile, {
      folder: "xyz", // optional
      resource_type: "image",
    });

    return Response.json({ success: true, url: result.secure_url });
  } catch (err) {
    console.error("Cloudinary upload error:", err);
    return Response.json({ error: "Upload failed" }, { status: 500 });
  }
}
