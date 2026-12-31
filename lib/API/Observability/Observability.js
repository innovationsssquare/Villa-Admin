import { apiFetch } from "@/lib/API/apiClient";

export const getObservabilityOverview = async () =>
  apiFetch("/Observability/overview", {
    fallbackData: null,
    logTag: "Observability Overview API",
  });

export const getObservabilityLogs = async ({
  source = "app",
  level = "all",
  search = "",
  minutes = 60,
  limit = 100,
} = {}) => {
  const params = new URLSearchParams();
  params.set("source", source);
  if (level && level !== "all") params.set("level", level);
  if (search) params.set("search", search);
  params.set("minutes", String(minutes));
  params.set("limit", String(limit));

  return apiFetch(`/Observability/logs?${params.toString()}`, {
    fallbackData: { status: "error", events: [], total: 0 },
    logTag: "Observability Logs API",
  });
};

export const getObservabilityTraffic = async ({ range = "24h" } = {}) => {
  const params = new URLSearchParams({ range: range === "7d" ? "7d" : "24h" });
  return apiFetch(`/Observability/traffic?${params.toString()}`, {
    fallbackData: null,
    logTag: "Observability Traffic API",
  });
};

export const runObservabilityAiAnalysis = async ({ range = "24h", signal } = {}) =>
  apiFetch("/Observability/ai-analyze", {
    method: "POST",
    body: { range: range === "7d" ? "7d" : "24h" },
    signal,
    fallbackData: null,
    logTag: "Observability AI API",
  });

export const getAlertConfig = async () =>
  apiFetch("/Observability/alerts/config", {
    fallbackData: null,
    logTag: "Observability Alerts Config API",
  });

export const updateAlertConfig = async (payload) =>
  apiFetch("/Observability/alerts/config", {
    method: "PATCH",
    body: payload,
    fallbackData: null,
    logTag: "Observability Alerts Config API",
  });

export const sendTestAlert = async (channel = "both") =>
  apiFetch("/Observability/alerts/test", {
    method: "POST",
    body: { channel },
    fallbackData: null,
    logTag: "Observability Test Alert API",
  });

export const getAlertHistory = async ({ page = 1, limit = 15 } = {}) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiFetch(`/Observability/alerts/history?${params.toString()}`, {
    fallbackData: [],
    logTag: "Observability Alert History API",
  });
};
