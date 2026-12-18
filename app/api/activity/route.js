import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/dbConnect";
import { verifyAdminAccessToken } from "@/lib/authServer";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function extractAdminToken(req) {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split("Bearer ")[1].trim();
  }
  const headerToken = req.headers.get("token");
  if (headerToken) return headerToken.trim();
  const cookieToken = req.cookies?.get?.("token")?.value;
  if (cookieToken) return cookieToken.trim();
  return null;
}

function inferChannelFromToken(token) {
  if (token?.channel === "web" || token?.channel === "app") {
    return token.channel;
  }
  const ua = String(token?.userAgent || "");
  if (/okhttp|expo|reactnative|cfnetwork|darwin|dalvik/i.test(ua)) {
    return "app";
  }
  if (/mozilla\/5\.0/i.test(ua)) {
    return "web";
  }
  return "unknown";
}

function formatDeviceLabel(userAgent, channel) {
  const ua = String(userAgent || "");
  if (!ua) {
    return channel === "web"
      ? "Web Browser"
      : channel === "app"
      ? "Mobile App"
      : "Recorded Account";
  }

  let browser = "";
  if (/expo/i.test(ua)) browser = "Expo App";
  else if (/okhttp/i.test(ua)) browser = "Android App";
  else if (/cfnetwork|darwin/i.test(ua) && !/mozilla/i.test(ua)) browser = "iOS App";
  else if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\//i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) browser = "Safari";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else browser = channel === "app" ? "Mobile App" : "Browser";

  let os = "";
  if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod|ios/i.test(ua)) os = "iOS";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return os ? `${browser} · ${os}` : browser;
}

function maskPhone(raw) {
  if (!raw) return "";
  const clean = String(raw).trim();
  if (clean.length <= 4) return clean;
  return `${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

function buildWhatsAppChatUrl(rawPhone, name, role) {
  if (!rawPhone) return null;
  let digits = String(rawPhone).replace(/\D/g, "");
  if (digits.length === 10) {
    digits = `91${digits}`;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = `91${digits.slice(1)}`;
  }
  if (digits.length < 10 || digits.length > 15) return null;

  const cleanName = String(name || "").trim();
  const hasPersonalName =
    cleanName &&
    !cleanName.startsWith("WhatsApp User") &&
    !cleanName.startsWith("Guest") &&
    cleanName !== "Property Owner";

  const greeting =
    role === "owner"
      ? `Hi${hasPersonalName ? ` ${cleanName}` : ""}, this is The Villa Camp Host Support team checking in regarding your host account.`
      : `Hi${hasPersonalName ? ` ${cleanName}` : ""}, this is The Villa Camp team reaching out regarding your inquiry/stay search. How can we assist you?`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`;
}

function resolveUserDisplay(u) {
  const explicitName = (u?.fullName || u?.name || "").trim();
  const maskedPhone = maskPhone(u?.mobile || u?.phone);
  const uid = String(u?.firebaseUID || "");
  const isWa = uid.startsWith("wa_");

  if (explicitName) {
    return {
      name: explicitName,
      authLabel: isWa ? "WhatsApp" : u?.googleId ? "Google" : u?.appleId ? "Apple" : "OTP",
      phoneMasked: maskedPhone,
    };
  }
  if (maskedPhone) {
    return {
      name: isWa ? `WhatsApp User (${maskedPhone})` : `Guest (${maskedPhone})`,
      authLabel: isWa ? "WhatsApp" : "OTP",
      phoneMasked: maskedPhone,
    };
  }
  if (u?.email) {
    return {
      name: u.email.split("@")[0] || "Guest User",
      authLabel: u?.googleId ? "Google" : u?.appleId ? "Apple" : "Email",
      phoneMasked: "",
    };
  }
  return {
    name: "Guest User",
    authLabel: isWa ? "WhatsApp" : "Account",
    phoneMasked: "",
  };
}

export async function GET(req) {
  try {
    const token = extractAdminToken(req);
    const adminPayload = verifyAdminAccessToken(token);
    if (!adminPayload) {
      return NextResponse.json(
        { success: false, message: "Unauthorized admin session" },
        { status: 401 }
      );
    }

    await connectDB();
    const db = mongoose.connection.db;
    if (!db) {
      return NextResponse.json(
        { success: false, message: "Database connection unavailable" },
        { status: 503 }
      );
    }

    const url = new URL(req.url);
    const role = (url.searchParams.get("role") || "all").toLowerCase();
    const status = (url.searchParams.get("status") || "all").toLowerCase();
    const channel = (url.searchParams.get("channel") || "all").toLowerCase();
    const timeframe = (url.searchParams.get("timeframe") || "all").toLowerCase();
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const parsedLimit = Number.parseInt(url.searchParams.get("limit") || "80", 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 150)
      : 80;

    const now = new Date();
    const last15m = new Date(now.getTime() - 15 * 60 * 1000);
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const istWall = new Date(now.getTime() + IST_OFFSET_MS);
    istWall.setUTCHours(0, 0, 0, 0);
    const todayStartIST = new Date(istWall.getTime() - IST_OFFSET_MS);

    const usersCol = db.collection("users");
    const ownersCol = db.collection("owners");
    const tokensCol = db.collection("refreshtokens");

    const activeUserFilter = {
      $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }],
    };
    const activeOwnerFilter = {
      $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }],
    };

    const [
      activeTokens,
      recentUsers,
      recentOwners,
      totalUsers,
      totalOwners,
      verifiedOwners,
      usersNew7d,
      ownersNew7d,
      usersActive15mCount,
      ownersActive15mCount,
      usersActive24hCount,
      ownersActive24hCount,
      usersLoginTodayCount,
      ownersLoginTodayCount,
    ] = await Promise.all([
      tokensCol
        .find(
          {
            role: { $in: ["customer", "owner"] },
            revokedAt: null,
            expiresAt: { $gt: now },
          },
          {
            projection: {
              userId: 1,
              role: 1,
              channel: 1,
              userAgent: 1,
              lastUsedAt: 1,
              createdAt: 1,
            },
          }
        )
        .sort({ lastUsedAt: -1 })
        .toArray(),
      usersCol
        .find(activeUserFilter, {
          projection: {
            _id: 1,
            fullName: 1,
            name: 1,
            email: 1,
            mobile: 1,
            phone: 1,
            profilePic: 1,
            firebaseUID: 1,
            googleId: 1,
            appleId: 1,
            lastActiveAt: 1,
            lastLoginAt: 1,
            lastActiveChannel: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        })
        .sort({ lastActiveAt: -1, updatedAt: -1, createdAt: -1 })
        .limit(150)
        .toArray(),
      ownersCol
        .find(activeOwnerFilter, {
          projection: {
            _id: 1,
            name: 1,
            email: 1,
            phone: 1,
            profilePic: 1,
            isVerified: 1,
            onboardingStatus: 1,
            lastActiveAt: 1,
            lastLoginAt: 1,
            lastActiveChannel: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        })
        .sort({ lastActiveAt: -1, updatedAt: -1, createdAt: -1 })
        .limit(150)
        .toArray(),
      usersCol.countDocuments(activeUserFilter),
      ownersCol.countDocuments(activeOwnerFilter),
      ownersCol.countDocuments({ ...activeOwnerFilter, isVerified: true }),
      usersCol.countDocuments({ ...activeUserFilter, createdAt: { $gte: last7d } }),
      ownersCol.countDocuments({ ...activeOwnerFilter, createdAt: { $gte: last7d } }),
      usersCol
        .find({ ...activeUserFilter, lastActiveAt: { $gte: last15m } }, { projection: { _id: 1 } })
        .toArray(),
      ownersCol
        .find({ ...activeOwnerFilter, lastActiveAt: { $gte: last15m } }, { projection: { _id: 1 } })
        .toArray(),
      usersCol
        .find({ ...activeUserFilter, lastActiveAt: { $gte: last24h } }, { projection: { _id: 1 } })
        .toArray(),
      ownersCol
        .find({ ...activeOwnerFilter, lastActiveAt: { $gte: last24h } }, { projection: { _id: 1 } })
        .toArray(),
      usersCol
        .find({ ...activeUserFilter, lastLoginAt: { $gte: todayStartIST } }, { projection: { _id: 1 } })
        .toArray(),
      ownersCol
        .find({ ...activeOwnerFilter, lastLoginAt: { $gte: todayStartIST } }, { projection: { _id: 1 } })
        .toArray(),
    ]);

    const userSessionMap = new Map();
    const ownerSessionMap = new Map();
    const active15mUserSet = new Set(usersActive15mCount.map((d) => String(d._id)));
    const active15mOwnerSet = new Set(ownersActive15mCount.map((d) => String(d._id)));
    const active24hUserSet = new Set(usersActive24hCount.map((d) => String(d._id)));
    const active24hOwnerSet = new Set(ownersActive24hCount.map((d) => String(d._id)));
    const loginTodayUserSet = new Set(usersLoginTodayCount.map((d) => String(d._id)));
    const loginTodayOwnerSet = new Set(ownersLoginTodayCount.map((d) => String(d._id)));

    const webUserSet = new Set();
    const appUserSet = new Set();
    const webOwnerSet = new Set();
    const appOwnerSet = new Set();

    for (const tok of activeTokens) {
      const id = String(tok.userId || "");
      if (!id) continue;
      const isOwner = tok.role === "owner";
      const targetMap = isOwner ? ownerSessionMap : userSessionMap;
      const ch = inferChannelFromToken(tok);

      if (isOwner) {
        if (ch === "web") webOwnerSet.add(id);
        else if (ch === "app") appOwnerSet.add(id);
      } else {
        if (ch === "web") webUserSet.add(id);
        else if (ch === "app") appUserSet.add(id);
      }

      if (tok.lastUsedAt && new Date(tok.lastUsedAt) >= last15m) {
        (isOwner ? active15mOwnerSet : active15mUserSet).add(id);
      }
      if (tok.lastUsedAt && new Date(tok.lastUsedAt) >= last24h) {
        (isOwner ? active24hOwnerSet : active24hUserSet).add(id);
      }
      if (tok.createdAt && new Date(tok.createdAt) >= todayStartIST) {
        (isOwner ? loginTodayOwnerSet : loginTodayUserSet).add(id);
      }

      const prev = targetMap.get(id);
      if (!prev) {
        targetMap.set(id, {
          count: 1,
          channel: ch,
          userAgent: tok.userAgent || null,
          lastUsedAt: tok.lastUsedAt || tok.createdAt || null,
          lastCreatedAt: tok.createdAt || null,
        });
      } else {
        prev.count += 1;
        if (tok.lastUsedAt && (!prev.lastUsedAt || new Date(tok.lastUsedAt) > new Date(prev.lastUsedAt))) {
          prev.lastUsedAt = tok.lastUsedAt;
          prev.userAgent = tok.userAgent || prev.userAgent;
          if (ch !== "unknown") prev.channel = ch;
        }
        if (tok.createdAt && (!prev.lastCreatedAt || new Date(tok.createdAt) > new Date(prev.lastCreatedAt))) {
          prev.lastCreatedAt = tok.createdAt;
        }
      }
    }

    const userDocMap = new Map(recentUsers.map((u) => [String(u._id), u]));
    const ownerDocMap = new Map(recentOwners.map((o) => [String(o._id), o]));

    const missingUserIds = [...userSessionMap.keys()]
      .filter((id) => !userDocMap.has(id) && mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    const missingOwnerIds = [...ownerSessionMap.keys()]
      .filter((id) => !ownerDocMap.has(id) && mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    if (missingUserIds.length > 0 || missingOwnerIds.length > 0) {
      const [extraUsers, extraOwners] = await Promise.all([
        missingUserIds.length > 0
          ? usersCol.find({ _id: { $in: missingUserIds } }).toArray()
          : [],
        missingOwnerIds.length > 0
          ? ownersCol.find({ _id: { $in: missingOwnerIds }, ...activeOwnerFilter }).toArray()
          : [],
      ]);
      extraUsers.forEach((u) => userDocMap.set(String(u._id), u));
      extraOwners.forEach((o) => ownerDocMap.set(String(o._id), o));
    }

    const feed = [];

    for (const u of userDocMap.values()) {
      const id = String(u._id);
      const sess = userSessionMap.get(id);
      const resolvedChannel =
        sess?.channel && sess.channel !== "unknown"
          ? sess.channel
          : u.lastActiveChannel || "unknown";
      const lastActiveAt =
        u.lastActiveAt || sess?.lastUsedAt || u.updatedAt || u.createdAt || null;
      const lastLoginAt = u.lastLoginAt || sess?.lastCreatedAt || u.createdAt || null;
      const hasActiveSession = Boolean(sess);
      const { name, authLabel, phoneMasked } = resolveUserDisplay(u);

      feed.push({
        id,
        role: "user",
        name,
        email: u.email || "",
        phoneMasked,
        whatsappUrl: buildWhatsAppChatUrl(u.mobile || u.phone, name, "user"),
        authLabel,
        profilePic: u.profilePic || null,
        channel: resolvedChannel,
        deviceLabel: formatDeviceLabel(sess?.userAgent, resolvedChannel),
        activeSessionCount: sess?.count || 0,
        isOnlineNow: false,
        hasActiveSession,
        lastActiveAt,
        lastLoginAt,
        createdAt: u.createdAt || null,
      });
    }

    for (const o of ownerDocMap.values()) {
      const id = String(o._id);
      const sess = ownerSessionMap.get(id);
      const resolvedChannel =
        sess?.channel && sess.channel !== "unknown"
          ? sess.channel
          : o.lastActiveChannel || "unknown";
      const lastActiveAt =
        o.lastActiveAt || sess?.lastUsedAt || o.updatedAt || o.createdAt || null;
      const lastLoginAt = o.lastLoginAt || sess?.lastCreatedAt || o.createdAt || null;
      const hasActiveSession = Boolean(sess);
      const ownerName = o.name?.trim() || "Property Owner";

      feed.push({
        id,
        role: "owner",
        name: ownerName,
        email: o.email || "",
        phoneMasked: maskPhone(o.phone),
        whatsappUrl: buildWhatsAppChatUrl(o.phone, ownerName, "owner"),
        profilePic: o.profilePic || null,
        channel: resolvedChannel,
        deviceLabel: formatDeviceLabel(sess?.userAgent, resolvedChannel),
        activeSessionCount: sess?.count || 0,
        isOnlineNow: false,
        hasActiveSession,
        isVerified: Boolean(o.isVerified),
        onboardingStatus: o.onboardingStatus || null,
        lastActiveAt,
        lastLoginAt,
        createdAt: o.createdAt || null,
      });
    }

    feed.sort((a, b) => {
      if (a.hasActiveSession !== b.hasActiveSession) return a.hasActiveSession ? -1 : 1;
      const tA = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
      const tB = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
      return tB - tA;
    });

    const timeframeCutoff =
      timeframe === "today"
        ? todayStartIST
        : timeframe === "7d"
        ? last7d
        : timeframe === "24h"
        ? last24h
        : timeframe === "15m"
        ? last15m
        : null;

    const filtered = feed.filter((item) => {
      if (role === "user" && item.role !== "user") return false;
      if (role === "owner" && item.role !== "owner") return false;
      if (status === "online" && !item.isOnlineNow) return false;
      if ((status === "active" || status === "logged_in") && !item.hasActiveSession) return false;
      if (status === "signed_out" && item.hasActiveSession) return false;
      if (channel === "web" && item.channel !== "web") return false;
      if (channel === "app" && item.channel !== "app") return false;
      if (timeframeCutoff) {
        const refDate = item.lastActiveAt || item.lastLoginAt || item.createdAt;
        if (!refDate || new Date(refDate) < timeframeCutoff) return false;
      }
      if (search) {
        const hay = `${item.name} ${item.email} ${item.phoneMasked} ${item.id} ${item.deviceLabel}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return NextResponse.json({
      success: true,
      data: {
        source: "mongodb_direct",
        summary: {
          onlineNow: {
            users: 0,
            owners: 0,
            admins: 0,
            total: 0,
            totalSockets: 0,
          },
          activeSessions: {
            users: userSessionMap.size,
            owners: ownerSessionMap.size,
            total: userSessionMap.size + ownerSessionMap.size,
            webUsers: webUserSet.size,
            appUsers: appUserSet.size,
            webOwners: webOwnerSet.size,
            appOwners: appOwnerSet.size,
          },
          activeLast15m: {
            users: active15mUserSet.size,
            owners: active15mOwnerSet.size,
            total: active15mUserSet.size + active15mOwnerSet.size,
          },
          activeLast24h: {
            users: active24hUserSet.size,
            owners: active24hOwnerSet.size,
            total: active24hUserSet.size + active24hOwnerSet.size,
          },
          loginsToday: {
            users: loginTodayUserSet.size,
            owners: loginTodayOwnerSet.size,
            total: loginTodayUserSet.size + loginTodayOwnerSet.size,
          },
          newSignupsLast7d: {
            users: usersNew7d,
            owners: ownersNew7d,
            total: usersNew7d + ownersNew7d,
          },
          totals: {
            users: totalUsers,
            owners: totalOwners,
            verifiedOwners,
            pendingOwners: Math.max(0, totalOwners - verifiedOwners),
          },
        },
        activity: filtered.slice(0, limit),
        totalMatching: filtered.length,
        generatedAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error("[Admin Activity API] Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load MongoDB activity records" },
      { status: 500 }
    );
  }
}
