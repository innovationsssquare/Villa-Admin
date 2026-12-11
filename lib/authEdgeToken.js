import crypto from "node:crypto";

const ADMIN_ROLES = new Set(["admin", "superadmin"]);

export function getAdminJwtSecret() {
  const raw =
    process.env.JWT_SECRET ||
    process.env.JWT_SECRECT ||
    process.env.NEXTAUTH_SECRET ||
    "";
  const secret = String(raw).trim();
  return secret || null;
}

/**
 * Verifies HS256 JWT signature, expiry, and admin/superadmin role using Node crypto.
 * Dependency-free for Next.js 16 proxy.ts (Node runtime) and Route Handlers.
 */
export function verifyAdminAccessToken(token) {
  try {
    if (typeof token !== "string" || !token.trim()) return null;
    const secret = getAdminJwtSecret();
    if (!secret) return null;

    const segments = token.trim().split(".");
    if (segments.length !== 3) return null;

    const [headerB64, payloadB64, sigB64] = segments;
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    const headerJson = Buffer.from(headerB64, "base64url").toString("utf8");
    const header = JSON.parse(headerJson);
    if (!header || header.alg !== "HS256") return null;

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest("base64url");

    const actualBuf = Buffer.from(sigB64, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (
      actualBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(actualBuf, expectedBuf)
    ) {
      return null;
    }

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson);
    if (!payload || typeof payload !== "object") return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
      return null;
    }
    if (typeof payload.nbf === "number" && payload.nbf > nowSec) {
      return null;
    }

    const role = String(payload.role || "").toLowerCase();
    if (!ADMIN_ROLES.has(role)) return null;

    return payload;
  } catch {
    return null;
  }
}
