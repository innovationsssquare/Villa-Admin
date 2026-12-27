// app/api/upload/route.js
import { cookies } from "next/headers";
import cloudinary from "@/lib/cloudinary";
import { getAdminJwtSecret, verifyAdminAccessToken } from "@/lib/authServer";

export const dynamic = "force-dynamic";

const ALLOWED_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const MAX_DATA_URL_LENGTH = 10_000_000;

export async function POST(req) {
  try {
    if (!getAdminJwtSecret()) {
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

    const decoded = verifyAdminAccessToken(token);
    if (!decoded) {
      return Response.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const { file } = body || {};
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

    const uploadFolder =
      String(process.env.CLOUDINARY_UPLOAD_FOLDER || "villacamp-admin")
        .trim()
        .replace(/[^a-zA-Z0-9/_-]/g, "") || "villacamp-admin";

    const result = await cloudinary.uploader.upload(normalizedFile, {
      folder: uploadFolder,
      resource_type: "image",
    });

    return Response.json({ success: true, url: result.secure_url });
  } catch (err) {
    console.error("Cloudinary upload error:", err);
    return Response.json({ error: "Upload failed" }, { status: 500 });
  }
}
