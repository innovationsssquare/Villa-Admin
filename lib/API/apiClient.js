import Cookies from "js-cookie";
import { BaseUrl } from "@/lib/API/Baseurl";
import { refreshAdminSession } from "@/lib/authClient";

export function buildAdminAuthHeaders({ isFormData = false, tokenOverride = null, extraHeaders = {} } = {}) {
  const token =
    tokenOverride ??
    Cookies.get("token") ??
    "";

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...extraHeaders,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers.token = token;
  }

  return headers;
}

/**
 * Unified backend API helper:
 * - Only attaches Authorization / token headers when present
 * - Retries once on HTTP 401 via single-flight refreshAdminSession()
 * - Checks res.ok and always returns structured failure shapes rather than raw strings
 */
export async function apiFetch(
  endpoint,
  {
    method = "GET",
    body,
    headers: customHeaders,
    isFormData = false,
    fallbackData = null,
    cache = "no-store",
    signal,
    logTag = "Admin API",
    baseUrl = BaseUrl,
  } = {}
) {
  const url = endpoint.startsWith("http") ? endpoint : `${baseUrl}${endpoint}`;
  const isMultipart = isFormData || (typeof FormData !== "undefined" && body instanceof FormData);

  const execute = (tokenOverride = null) =>
    fetch(url, {
      method,
      cache,
      ...(signal ? { signal } : {}),
      headers: buildAdminAuthHeaders({
        isFormData: isMultipart,
        tokenOverride,
        extraHeaders: customHeaders,
      }),
      ...(body !== undefined
        ? {
            body: isMultipart || typeof body === "string" ? body : JSON.stringify(body),
          }
        : {}),
    });

  try {
    let res = await execute();

    if (res.status === 401 && typeof window !== "undefined") {
      const refreshedToken = await refreshAdminSession();
      if (refreshedToken) {
        res = await execute(refreshedToken);
      }
    }

    const parsed = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        ...(parsed && typeof parsed === "object" ? parsed : {}),
        success: false,
        status: false,
        httpStatus: res.status,
        data: parsed?.data ?? fallbackData,
        stats: parsed?.stats ?? null,
        message:
          parsed?.message ||
          parsed?.error ||
          `HTTP error ${res.status || "unknown"}`,
      };
    }

    if (parsed === null || parsed === undefined) {
      return { success: false, status: false, data: fallbackData, stats: null };
    }

    return parsed;
  } catch (err) {
    console.warn(`[${logTag}] Request to ${endpoint} failed:`, err?.message || err);
    return {
      success: false,
      status: false,
      data: fallbackData,
      stats: null,
      message: err?.message || "Server response failed",
    };
  }
}
