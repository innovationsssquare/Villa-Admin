import { apiFetch } from "@/lib/API/apiClient";

export const getAiStatus = async () =>
  apiFetch("/Ai/status", {
    fallbackData: null,
    logTag: "AI Status API",
  });

export const askVillaAi = async ({ question, history = [], signal } = {}) =>
  apiFetch("/Ai/chat", {
    method: "POST",
    body: { question, history },
    signal,
    fallbackData: null,
    logTag: "AI Chat API",
  });

export const generateDailyAiBriefing = async ({ forceRefresh = false, signal } = {}) =>
  apiFetch("/Ai/daily-briefing", {
    method: "POST",
    body: { forceRefresh },
    signal,
    fallbackData: null,
    logTag: "AI Briefing API",
  });

export const runNaturalLanguageSearch = async ({ query, page = 1, limit = 10, signal } = {}) =>
  apiFetch("/Ai/nl-search", {
    method: "POST",
    body: { query, page, limit },
    signal,
    fallbackData: null,
    logTag: "AI NL Search API",
  });

export const assistHostInquiry = async (id, { action = "summarize", signal } = {}) =>
  apiFetch(`/Ai/host-inquiry/${encodeURIComponent(String(id))}`, {
    method: "POST",
    body: { action },
    signal,
    fallbackData: null,
    logTag: "AI Inquiry API",
  });

export const assistSupportTicket = async (id, { action = "summarize", signal } = {}) =>
  apiFetch(`/Ai/support-ticket/${encodeURIComponent(String(id))}`, {
    method: "POST",
    body: { action },
    signal,
    fallbackData: null,
    logTag: "AI Support API",
  });

export const summarizeDisputeCase = async (id, { signal } = {}) =>
  apiFetch(`/Ai/dispute/${encodeURIComponent(String(id))}/summarize`, {
    method: "POST",
    body: {},
    signal,
    fallbackData: null,
    logTag: "AI Dispute API",
  });

export const reviewPropertyWithAi = async ({ propertyType, propertyId, signal } = {}) =>
  apiFetch("/Ai/property-review", {
    method: "POST",
    body: { propertyType, propertyId },
    signal,
    fallbackData: null,
    logTag: "AI Property Review API",
  });

export const explainBusinessInsights = async ({ days = 7, signal } = {}) =>
  apiFetch("/Ai/insights", {
    method: "POST",
    body: { days },
    signal,
    fallbackData: null,
    logTag: "AI Insights API",
  });
