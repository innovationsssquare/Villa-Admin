import { getBaseUrl, getSocketUrl } from "@/lib/API/Baseurl";

let outageActive = false;
let lastProbePromise = null;
let lastOutageCheckAt = 0;
const listeners = new Set();

export const OUTAGE_RETRY_MS = 15000;
const PROBE_COOLDOWN_MS = 5000;
const PROBE_TIMEOUT_MS = 5000;

export function getHealthUrl() {
  return `${getSocketUrl().replace(/\/+$/, "")}/health`;
}

export function getApiOrigin() {
  try {
    return new URL(getBaseUrl()).origin;
  } catch {
    return "";
  }
}

export function isBackendApiUrl(inputUrl) {
  if (!inputUrl || typeof inputUrl !== "string") return false;
  const apiOrigin = getApiOrigin();
  if (!apiOrigin) return false;
  try {
    const base = typeof window !== "undefined" ? window.location.origin : apiOrigin;
    const parsed = new URL(inputUrl, base);
    return parsed.origin === apiOrigin && parsed.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

export function isHealthUrl(inputUrl) {
  if (!inputUrl || typeof inputUrl !== "string") return false;
  try {
    const health = new URL(getHealthUrl());
    const base = typeof window !== "undefined" ? window.location.origin : health.origin;
    const parsed = new URL(inputUrl, base);
    return (
      parsed.origin === health.origin &&
      (parsed.pathname === "/health" || parsed.pathname === "/api/health")
    );
  } catch {
    return false;
  }
}

export function isBackendUnavailable() {
  return outageActive;
}

export function subscribeBackendStatus(listener) {
  if (typeof listener !== "function") return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(status) {
  listeners.forEach((fn) => {
    try {
      fn(status);
    } catch {}
  });
}

export function setBackendUnavailable(nextDown) {
  const val = Boolean(nextDown);
  if (outageActive === val) return;
  outageActive = val;
  notify(outageActive);
}

export function sanitizeReturnPath(raw) {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("://") ||
    trimmed.startsWith("/server-issue")
  ) {
    return "/";
  }
  return trimmed;
}

export async function probeBackendHealth({ force = false } = {}) {
  if (typeof window === "undefined") return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }

  const now = Date.now();
  if (!force && lastProbePromise) return lastProbePromise;
  if (!force && !outageActive && now - lastOutageCheckAt < PROBE_COOLDOWN_MS) {
    return true;
  }

  lastOutageCheckAt = now;
  const rawFetch = window.__villaAdminRawFetch || window.fetch.bind(window);

  lastProbePromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    try {
      const res = await rawFetch(getHealthUrl(), {
        method: "GET",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => null);
      if (data && data.status === "ok" && data.database !== "disconnected") {
        setBackendUnavailable(false);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
      lastProbePromise = null;
    }
  })();

  const healthy = await lastProbePromise;
  if (!healthy) {
    setBackendUnavailable(true);
  }
  return healthy;
}

export function createUnavailableResponse() {
  return new Response(
    JSON.stringify({
      success: false,
      status: false,
      code: "SERVER_UNAVAILABLE",
      message: "Backend service is temporarily unavailable. Please try again shortly.",
    }),
    {
      status: 503,
      headers: { "Content-Type": "application/json" },
    }
  );
}
