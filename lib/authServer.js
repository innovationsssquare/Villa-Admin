import crypto from "crypto";
import jwt from "jsonwebtoken";
import Admin from "../Model/Adminschema.js";
import AdminSession from "../Model/AdminSessionschema.js";
import { getAdminJwtSecret, verifyAdminAccessToken } from "./authEdgeToken.js";

export { getAdminJwtSecret, verifyAdminAccessToken };

export const ADMIN_ACCESS_TOKEN_TTL_SECONDS = 60 * 60; // 1 hour (rotated via HttpOnly admin_refresh cookie)
export const ADMIN_REFRESH_TOKEN_DEFAULT_DAYS = 7;
export const ADMIN_REFRESH_TOKEN_REMEMBER_DAYS = 30;
export const ADMIN_REFRESH_COOKIE = "admin_refresh";
export const ADMIN_SESSION_HINT_COOKIE = "admin_has_session";

const REFRESH_PREFIX = "var1_";
const ROTATION_GRACE_MS = 30 * 1000;
const MAX_ACTIVE_FAMILIES_PER_ADMIN = 15;
const RATE_LIMIT_MAP_MAX = 2000;
const rateLimitStore = new Map();
const localGraceCache = new Map();

export function extractClientIp(req) {
  const forwardedFor = req?.headers?.get?.("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim().slice(0, 64) || "unknown";
  }
  const realIp = req?.headers?.get?.("x-real-ip");
  if (realIp) {
    return realIp.trim().slice(0, 64) || "unknown";
  }
  return "unknown";
}

/**
 * Sliding-window in-memory rate limiter for auth endpoints.
 */
export function checkAuthRateLimit(
  key,
  { maxAttempts = 5, windowMs = 15 * 60 * 1000 } = {}
) {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, remaining: maxAttempts, retryAfterSeconds: 0 };
  }
  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - entry.count),
    retryAfterSeconds: 0,
  };
}

export function recordAuthFailure(key, { windowMs = 15 * 60 * 1000 } = {}) {
  const now = Date.now();
  if (rateLimitStore.size >= RATE_LIMIT_MAP_MAX) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey) rateLimitStore.delete(oldestKey);
  }
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
}

export function clearAuthFailures(key) {
  rateLimitStore.delete(key);
}

/**
 * Hashes password using PBKDF2-HMAC-SHA512 (100,000 iterations) compatible with villa-backend v2 format.
 */
export function hashAdminPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(password, salt, 100000, 64, "sha512")
    .toString("hex");
  return `v2:${salt}:${hash}`;
}

/**
 * Verifies password against v2 (100k iter) or legacy 1k-iter PBKDF2 hashes.
 * Rejects unhashed plaintext passwords cleanly.
 */
export function verifyAdminPassword(password, storedPassword) {
  if (
    typeof password !== "string" ||
    typeof storedPassword !== "string" ||
    !storedPassword.includes(":")
  ) {
    return { valid: false, needsUpgrade: false };
  }

  const parts = storedPassword.split(":");
  if (parts[0] === "v2" && parts.length === 3) {
    const [, salt, hash] = parts;
    if (!salt || !hash) return { valid: false, needsUpgrade: false };
    const testHash = crypto
      .pbkdf2Sync(password, salt, 100000, 64, "sha512")
      .toString("hex");
    const a = Buffer.from(hash, "utf8");
    const b = Buffer.from(testHash, "utf8");
    return {
      valid: a.length === b.length && crypto.timingSafeEqual(a, b),
      needsUpgrade: false,
    };
  }

  if (parts.length === 2) {
    const [salt, hash] = parts;
    if (!salt || !hash) return { valid: false, needsUpgrade: false };
    const testHash = crypto
      .pbkdf2Sync(password, salt, 1000, 64, "sha512")
      .toString("hex");
    const a = Buffer.from(hash, "utf8");
    const b = Buffer.from(testHash, "utf8");
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { valid, needsUpgrade: valid };
  }

  return { valid: false, needsUpgrade: false };
}

export function signAdminAccessToken(admin) {
  const secret = getAdminJwtSecret();
  if (!secret) {
    throw new Error("Server authentication secret is not configured");
  }
  const role = admin?.isSuperAdmin ? "superadmin" : "admin";
  return jwt.sign(
    {
      id: String(admin._id),
      _id: String(admin._id),
      email: admin.email,
      fullName: admin.fullName,
      role,
    },
    secret,
    {
      algorithm: "HS256",
      expiresIn: `${ADMIN_ACCESS_TOKEN_TTL_SECONDS}s`,
    }
  );
}

export function getAllowedAdminEmails() {
  const rawAllowed = process.env.ALLOWED_ADMIN_EMAILS || "";
  return rawAllowed
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function hashRefreshToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function createOpaqueRefreshToken() {
  return `${REFRESH_PREFIX}${crypto.randomBytes(48).toString("base64url")}`;
}

function isValidRefreshTokenFormat(rawToken) {
  return (
    typeof rawToken === "string" &&
    /^var1_[A-Za-z0-9_-]{32,128}$/.test(rawToken.trim())
  );
}

export function sanitizeAdminObject(admin) {
  if (!admin) return null;
  const adminData = admin.toObject ? admin.toObject() : { ...admin };
  delete adminData.password;
  return adminData;
}

async function pruneOldFamilies(adminId) {
  try {
    const families = await AdminSession.aggregate([
      {
        $match: {
          adminId,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        },
      },
      { $group: { _id: "$familyId", latest: { $max: "$lastUsedAt" } } },
      { $sort: { latest: -1 } },
      { $skip: MAX_ACTIVE_FAMILIES_PER_ADMIN },
    ]);
    if (families.length > 0) {
      await AdminSession.updateMany(
        { familyId: { $in: families.map((f) => f._id) }, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: "session_limit_pruned" } }
      );
    }
  } catch (err) {
    console.warn("Admin session prune warning:", err?.message || err);
  }
}

export async function issueAdminSession({
  admin,
  authProvider = "password",
  rememberMe = true,
  familyId = null,
}) {
  const accessToken = signAdminAccessToken(admin);
  const refreshToken = createOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const resolvedFamilyId = familyId || crypto.randomUUID();
  const ttlDays = rememberMe
    ? ADMIN_REFRESH_TOKEN_REMEMBER_DAYS
    : ADMIN_REFRESH_TOKEN_DEFAULT_DAYS;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);

  await AdminSession.create({
    tokenHash,
    familyId: resolvedFamilyId,
    adminId: admin._id,
    authProvider,
    rememberMe: Boolean(rememberMe),
    expiresAt,
    lastUsedAt: now,
  });

  if (!familyId) {
    pruneOldFamilies(admin._id).catch(() => {});
  }

  return {
    accessToken,
    refreshToken,
    tokenHash,
    expiresIn: ADMIN_ACCESS_TOKEN_TTL_SECONDS,
    refreshMaxAgeSeconds: ttlDays * 24 * 60 * 60,
    admin: sanitizeAdminObject(admin),
  };
}

export async function rotateAdminRefreshSession(rawRefreshToken) {
  if (!isValidRefreshTokenFormat(rawRefreshToken)) {
    return { error: "Invalid refresh session", status: 401 };
  }

  const tokenHash = hashRefreshToken(rawRefreshToken.trim());
  const now = new Date();
  const graceUntil = new Date(now.getTime() + ROTATION_GRACE_MS);

  const claimed = await AdminSession.findOneAndUpdate(
    {
      tokenHash,
      revokedAt: null,
      rotatedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { rotatedAt: now, graceUntil, lastUsedAt: now } },
    { new: true }
  );

  if (claimed) {
    const admin = await Admin.findOne({
      _id: claimed.adminId,
      deletedAt: null,
    });
    if (!admin) {
      await AdminSession.updateMany(
        { familyId: claimed.familyId, revokedAt: null },
        { $set: { revokedAt: now, revokedReason: "account_unavailable" } }
      );
      return { error: "Admin account unavailable", status: 401 };
    }

    if (claimed.authProvider === "google") {
      const allowedEmails = getAllowedAdminEmails();
      if (
        allowedEmails.length === 0 ||
        !allowedEmails.includes(String(admin.email || "").trim().toLowerCase())
      ) {
        await AdminSession.updateMany(
          { familyId: claimed.familyId, revokedAt: null },
          { $set: { revokedAt: now, revokedReason: "whitelist_revoked" } }
        );
        return { error: "Admin access revoked", status: 403 };
      }
    }

    const issued = await issueAdminSession({
      admin,
      authProvider: claimed.authProvider,
      rememberMe: claimed.rememberMe,
      familyId: claimed.familyId,
    });

    await AdminSession.updateOne(
      { _id: claimed._id },
      { $set: { replacedByTokenHash: issued.tokenHash } }
    );

    if (localGraceCache.size >= 200) {
      const firstKey = localGraceCache.keys().next().value;
      if (firstKey) localGraceCache.delete(firstKey);
    }
    localGraceCache.set(tokenHash, {
      expiresAt: Date.now() + ROTATION_GRACE_MS,
      result: issued,
    });

    return { session: issued, status: 200 };
  }

  const existing = await AdminSession.findOne({ tokenHash });
  if (!existing || existing.revokedAt || existing.expiresAt <= now) {
    return { error: "Refresh session invalid or expired", status: 401 };
  }

  if (existing.rotatedAt) {
    if (existing.graceUntil && now <= existing.graceUntil) {
      const cached = localGraceCache.get(tokenHash);
      if (cached && cached.expiresAt > Date.now()) {
        return { session: cached.result, status: 200 };
      }
      const admin = await Admin.findOne({
        _id: existing.adminId,
        deletedAt: null,
      });
      if (!admin) {
        return { error: "Admin account unavailable", status: 401 };
      }
      const issued = await issueAdminSession({
        admin,
        authProvider: existing.authProvider,
        rememberMe: existing.rememberMe,
        familyId: existing.familyId,
      });
      return { session: issued, status: 200 };
    }

    await AdminSession.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: "reuse_detected" } }
    );
    return { error: "Session invalidated due to token reuse", status: 401 };
  }

  return { error: "Unable to verify session", status: 401 };
}

export async function revokeAdminSession(rawRefreshToken) {
  if (!isValidRefreshTokenFormat(rawRefreshToken)) return;
  const tokenHash = hashRefreshToken(rawRefreshToken.trim());
  localGraceCache.delete(tokenHash);
  const existing = await AdminSession.findOne({ tokenHash }).select("familyId");
  if (existing?.familyId) {
    await AdminSession.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: "user_logout" } }
    );
  }
}

export function applySessionCookies(
  response,
  { accessToken, refreshToken, refreshMaxAgeSeconds }
) {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(ADMIN_REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: refreshMaxAgeSeconds,
  });
  response.cookies.set(ADMIN_SESSION_HINT_COOKIE, "1", {
    httpOnly: false,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: refreshMaxAgeSeconds,
  });
  response.cookies.set("token", accessToken, {
    httpOnly: false,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: ADMIN_ACCESS_TOKEN_TTL_SECONDS,
  });
  return response;
}

export function clearSessionCookies(response) {
  const isProd = process.env.NODE_ENV === "production";
  for (const [name, httpOnly] of [
    [ADMIN_REFRESH_COOKIE, true],
    [ADMIN_SESSION_HINT_COOKIE, false],
    ["token", false],
  ]) {
    response.cookies.set(name, "", {
      httpOnly,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}
