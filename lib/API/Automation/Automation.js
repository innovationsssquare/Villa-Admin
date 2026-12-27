import { apiFetch } from "@/lib/API/apiClient";

export const getAutomationRules = async () =>
  apiFetch("/Automation/rules", {
    fallbackData: { rules: [], scheduler: null },
    logTag: "Automation Rules API",
  });

export const updateAutomationRule = async (ruleKey, payload) =>
  apiFetch(`/Automation/rules/${encodeURIComponent(ruleKey)}`, {
    method: "PATCH",
    body: payload,
    fallbackData: null,
    logTag: "Automation Update API",
  });

export const previewAutomationRule = async (ruleKey) =>
  apiFetch(`/Automation/rules/${encodeURIComponent(ruleKey)}/preview`, {
    method: "POST",
    fallbackData: null,
    logTag: "Automation Preview API",
  });

export const runAutomationRuleNow = async (ruleKey) =>
  apiFetch(`/Automation/rules/${encodeURIComponent(ruleKey)}/run`, {
    method: "POST",
    fallbackData: null,
    logTag: "Automation Run API",
  });

export const getAutomationHistory = async ({
  ruleKey = "all",
  status = "all",
  trigger = "all",
  page = 1,
  limit = 20,
  sortBy = "startedAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (ruleKey && ruleKey !== "all") params.append("ruleKey", ruleKey);
  if (status && status !== "all") params.append("status", status);
  if (trigger && trigger !== "all") params.append("trigger", trigger);
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return apiFetch(`/Automation/history?${params.toString()}`, {
    fallbackData: [],
    logTag: "Automation History API",
  });
};

export const getAutomationReminders = async ({
  status = "all",
  category = "all",
  includeDismissed = false,
  page = 1,
  limit = 20,
  sortBy = "lastTriggeredAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (status && status !== "all") params.append("status", status);
  if (category && category !== "all") params.append("category", category);
  if (includeDismissed) params.append("includeDismissed", "true");
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return apiFetch(`/Automation/reminders?${params.toString()}`, {
    fallbackData: [],
    logTag: "Automation Reminders API",
  });
};

export const markReminderRead = async (id) =>
  apiFetch(`/Automation/reminders/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
    fallbackData: null,
    logTag: "Automation Reminders API",
  });

export const dismissReminder = async (id) =>
  apiFetch(`/Automation/reminders/${encodeURIComponent(id)}/dismiss`, {
    method: "PATCH",
    fallbackData: null,
    logTag: "Automation Reminders API",
  });

export const markAllRemindersRead = async () =>
  apiFetch("/Automation/reminders/read-all", {
    method: "PATCH",
    fallbackData: null,
    logTag: "Automation Reminders API",
  });

export const getDailyBriefing = async () =>
  apiFetch("/Automation/briefing", {
    fallbackData: null,
    logTag: "Daily Briefing API",
  });

export const getAutomationPreferences = async () =>
  apiFetch("/Automation/preferences", {
    fallbackData: null,
    logTag: "Automation Preferences API",
  });

export const updateAutomationPreferences = async (payload) =>
  apiFetch("/Automation/preferences", {
    method: "PATCH",
    body: payload,
    fallbackData: null,
    logTag: "Automation Preferences API",
  });
