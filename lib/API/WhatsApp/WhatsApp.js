import Cookies from "js-cookie";
import { apiFetch } from "@/lib/API/apiClient";
import { BaseUrl } from "@/lib/API/Baseurl";
import { refreshAdminSession } from "@/lib/authClient";

export const getWhatsAppConfigStatus = async () =>
  apiFetch("/WhatsApp/config-status", {
    fallbackData: null,
    logTag: "WhatsApp Config API",
  });

export const getWhatsAppSummary = async () =>
  apiFetch("/WhatsApp/summary", {
    fallbackData: {
      totalConversations: 0,
      openCount: 0,
      pendingCount: 0,
      resolvedCount: 0,
      unreadConversations: 0,
      totalUnreadMessages: 0,
      within24hCount: 0,
    },
    logTag: "WhatsApp Summary API",
  });

export const listWhatsAppConversations = async ({
  page = 1,
  limit = 25,
  search = "",
  status = "all",
  unreadOnly = false,
  assignedTo = "all",
  windowOpen = "all",
  label = "all",
  sortBy = "lastMessageAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (search && search.trim()) params.append("search", search.trim());
  if (status && status !== "all") params.append("status", status);
  if (unreadOnly) params.append("unreadOnly", "true");
  if (assignedTo && assignedTo !== "all") params.append("assignedTo", assignedTo);
  if (windowOpen && windowOpen !== "all") params.append("windowOpen", windowOpen);
  if (label && label !== "all") params.append("label", label);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return apiFetch(`/WhatsApp/conversations?${params.toString()}`, {
    fallbackData: [],
    logTag: "WhatsApp Conversations API",
  });
};

export const getWhatsAppConversationDetail = async (id) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}`, {
    fallbackData: null,
    logTag: "WhatsApp Conversation API",
  });

export const startWhatsAppConversation = async ({ phone, name = "" }) =>
  apiFetch("/WhatsApp/conversations/start", {
    method: "POST",
    body: { phone, name },
    fallbackData: null,
    logTag: "WhatsApp Start API",
  });

export const listWhatsAppMessages = async (id, { limit = 50, before = null } = {}) => {
  const params = new URLSearchParams();
  params.append("limit", String(limit));
  if (before) params.append("before", before);

  return apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}/messages?${params.toString()}`, {
    fallbackData: [],
    logTag: "WhatsApp Messages API",
  });
};

export const markWhatsAppConversationRead = async (id) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}/read`, {
    method: "POST",
    fallbackData: null,
    logTag: "WhatsApp Read API",
  });

export const sendWhatsAppReply = async (id, { text, replyToWamid = null }) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}/reply`, {
    method: "POST",
    body: { text, replyToWamid },
    fallbackData: null,
    logTag: "WhatsApp Reply API",
  });

export const sendWhatsAppTemplateReply = async (
  id,
  { templateName, languageCode = "en", parameters = [], previewText = "" }
) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}/send-template`, {
    method: "POST",
    body: { templateName, languageCode, parameters, previewText },
    fallbackData: null,
    logTag: "WhatsApp Template API",
  });

export const updateWhatsAppConversation = async (id, payload) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: payload,
    fallbackData: null,
    logTag: "WhatsApp Update API",
  });

export const addWhatsAppInternalNote = async (id, text) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}/notes`, {
    method: "POST",
    body: { text },
    fallbackData: null,
    logTag: "WhatsApp Note API",
  });

export const convertWhatsAppToHostInquiry = async (id, payload) =>
  apiFetch(`/WhatsApp/conversations/${encodeURIComponent(id)}/convert-inquiry`, {
    method: "POST",
    body: payload,
    fallbackData: null,
    logTag: "WhatsApp Inquiry API",
  });

export const getWhatsAppTemplatesAndQuickReplies = async ({ refresh = false } = {}) =>
  apiFetch(`/WhatsApp/templates${refresh ? "?refresh=true" : ""}`, {
    fallbackData: { source: "none", templates: [], quickReplies: [] },
    logTag: "WhatsApp Templates API",
  });

async function authBinaryFetch(url, options = {}, retried = false) {
  const token = typeof window !== "undefined" ? Cookies.get("token") || "" : "";
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}`, token } : {}),
  };

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 && !retried) {
    const newToken = await refreshAdminSession();
    if (newToken) {
      return authBinaryFetch(url, options, true);
    }
  }
  return res;
}

export const uploadWhatsAppMedia = async (id, file, caption = "") => {
  try {
    const safeName = String(file?.name || "attachment").replace(/[^a-zA-Z0-9._-]/g, "_");
    const safeCaption = String(caption || "").trim().slice(0, 1024);
    const res = await authBinaryFetch(
      `${BaseUrl}/WhatsApp/conversations/${encodeURIComponent(id)}/send-media`,
      {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "x-filename": safeName,
          ...(safeCaption ? { "x-caption": safeCaption } : {}),
        },
        body: file,
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        code: json?.code,
        message: json?.message || "Failed to send media attachment",
      };
    }
    return json || { success: true };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Network error uploading media",
    };
  }
};

export const fetchWhatsAppMediaBlob = async (mediaId) => {
  try {
    const res = await authBinaryFetch(
      `${BaseUrl}/WhatsApp/media/${encodeURIComponent(mediaId)}`,
      { method: "GET" }
    );
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
};
