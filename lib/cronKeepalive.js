import crypto from "crypto";
import { NextResponse } from "next/server";

function isAuthorizedCronRequest(request) {
  const cronSecret = String(process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return true;

  const authHeader = request?.headers?.get?.("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return false;

  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(cronSecret, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function runKeepaliveCron(request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const rawBase =
      process.env.PRODUCTION_URL ||
      process.env.NEXT_PUBLIC_PRODUCTION_URL ||
      "";
    const trimmed = rawBase.trim();

    if (!trimmed) {
      return NextResponse.json({
        ok: true,
        message: "Keepalive not configured for current environment",
      });
    }

    const parsed = new URL(trimmed.replace(/\/api\/v1\/?$/, ""));
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return NextResponse.json(
        { ok: false, error: "Invalid backend URL scheme" },
        { status: 500 }
      );
    }

    const backendUrl = `${parsed.origin}/keepalive`;
    const response = await fetch(backendUrl, { cache: "no-store" });

    if (!response.ok) {
      return NextResponse.json(
        { ok: false, message: `Upstream status ${response.status}` },
        { status: 502 }
      );
    }

    const data = await response.json().catch(() => ({}));
    return NextResponse.json({
      ok: true,
      message: "Keepalive ping sent successfully",
      backendResponse: data,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error?.message || "Keepalive ping failed" },
      { status: 502 }
    );
  }
}
