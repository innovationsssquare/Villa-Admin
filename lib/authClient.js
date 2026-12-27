"use client";

import Cookies from "js-cookie";
import { disconnectAdminSocket, syncAdminSocketAuth } from "@/lib/Socket/socketClient";

const AUTH_LOCAL_STORAGE_KEYS = [
  "fullName",
  "profilePic",
  "token",
  "adminToken",
];

let refreshInFlight = null;

export function getAdminCookieOptions(days = 1) {
  const isHttps =
    typeof window !== "undefined" && window.location?.protocol === "https:";
  return {
    expires: days,
    path: "/",
    sameSite: "lax",
    ...(isHttps ? { secure: true } : {}),
  };
}

export function setAdminTokenCookie(token) {
  if (!token || typeof window === "undefined") return;
  Cookies.set("token", token, getAdminCookieOptions(1 / 24));
  syncAdminSocketAuth(token);
}

export function clearAdminAuthClientState() {
  if (typeof window === "undefined") return;
  Cookies.remove("token", { path: "/" });
  Cookies.remove("admin_has_session", { path: "/" });
  for (const key of AUTH_LOCAL_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
}

/**
 * Single-flight access token refresh using the HttpOnly admin_refresh cookie.
 */
export async function refreshAdminSession() {
  if (typeof window === "undefined") return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.token) {
        clearAdminAuthClientState();
        return null;
      }
      setAdminTokenCookie(data.token);
      if (data.admin?.fullName) {
        localStorage.setItem("fullName", data.admin.fullName);
      }
      if (data.admin?.profilePic) {
        localStorage.setItem("profilePic", data.admin.profilePic);
      }
      return data.token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function logoutAdminSession() {
  if (typeof window === "undefined") return;
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    });
  } catch {}
  disconnectAdminSocket();
  clearAdminAuthClientState();
}
