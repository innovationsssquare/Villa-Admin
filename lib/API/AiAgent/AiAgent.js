import { apiFetch } from "@/lib/API/apiClient";

export const getAgentOverview = async () =>
  apiFetch("/Agent/overview", {
    fallbackData: null,
    logTag: "AI Agent Overview API",
  });

export const listAgentWorkflows = async ({
  status = "all",
  workflowKey = "all",
  page = 1,
  limit = 20,
  sortBy = "startedAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (status && status !== "all") params.append("status", status);
  if (workflowKey && workflowKey !== "all") params.append("workflowKey", workflowKey);
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  return apiFetch(`/Agent/workflows?${params.toString()}`, {
    fallbackData: [],
    logTag: "AI Agent Workflows API",
  });
};

export const runAgentWorkflow = async (workflowKey) =>
  apiFetch("/Agent/workflows/run", {
    method: "POST",
    body: { workflowKey },
    fallbackData: null,
    logTag: "AI Agent Run API",
  });

export const controlAgentWorkflow = async (id, action) =>
  apiFetch(`/Agent/workflows/${encodeURIComponent(id)}/${encodeURIComponent(action)}`, {
    method: "PATCH",
    fallbackData: null,
    logTag: "AI Agent Control API",
  });

export const listAgentApprovals = async ({
  status = "pending",
  actionType = "all",
  workflowId = "",
  page = 1,
  limit = 20,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (status) params.append("status", status);
  if (actionType && actionType !== "all") params.append("actionType", actionType);
  if (workflowId) params.append("workflowId", workflowId);
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  return apiFetch(`/Agent/approvals?${params.toString()}`, {
    fallbackData: [],
    logTag: "AI Agent Approvals API",
  });
};

export const reviewAgentApproval = async (id, { decision, editedContent, editedDate, reviewNote } = {}) =>
  apiFetch(`/Agent/approvals/${encodeURIComponent(id)}/review`, {
    method: "POST",
    body: { decision, editedContent, editedDate, reviewNote },
    fallbackData: null,
    logTag: "AI Agent Review API",
  });

export const getAgentSettings = async () =>
  apiFetch("/Agent/settings", {
    fallbackData: null,
    logTag: "AI Agent Settings API",
  });

export const saveAgentSettings = async (payload) =>
  apiFetch("/Agent/settings", {
    method: "PATCH",
    body: payload,
    fallbackData: null,
    logTag: "AI Agent Settings API",
  });
