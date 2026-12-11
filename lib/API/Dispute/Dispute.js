import { apiFetch } from "@/lib/API/apiClient";

const safeDisputeFetch = (endpoint, options = {}) =>
  apiFetch(endpoint, {
    fallbackData: [],
    logTag: "Dispute API",
    ...options,
  });

/**
 * Fetch all disputes with pagination, filters, and KPI summary stats
 */
export const getAllDisputes = async ({
  page = 1,
  limit = 10,
  status = "ALL",
  priority = "ALL",
  search = "",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (status && status !== "ALL") params.append("status", status);
  if (priority && priority !== "ALL") params.append("priority", priority);
  if (search) params.append("search", search);

  return safeDisputeFetch(`/Dispute?${params.toString()}`);
};

/**
 * Fetch a single dispute by ID
 */
export const getDisputeById = async (id) => safeDisputeFetch(`/Dispute/${id}`);

/**
 * Update dispute status (e.g., INVESTIGATING, ESCALATED, RESOLVED)
 */
export const updateDisputeStatus = async (id, { status, note }) =>
  safeDisputeFetch(`/Dispute/${id}/status`, {
    method: "PATCH",
    body: { status, note },
  });

/**
 * Add an internal admin note to a dispute
 */
export const addAdminNote = async (id, { note, isInternal = true }) =>
  safeDisputeFetch(`/Dispute/${id}/notes`, {
    method: "POST",
    body: { note, isInternal },
  });

/**
 * Execute resolution for a dispute (REFUNDED, PAID_TO_OWNER, SPLIT_RESOLVED, DISMISSED)
 */
export const resolveDispute = async (
  id,
  { action, amountRefunded = 0, amountPaidToOwner = 0, summary }
) =>
  safeDisputeFetch(`/Dispute/${id}/resolve`, {
    method: "POST",
    body: {
      action,
      amountRefunded,
      amountPaidToOwner,
      summary,
    },
  });

/**
 * Create a new dispute (used by Admin on behalf of customer/owner or directly)
 */
export const createDispute = async (payload) =>
  safeDisputeFetch(`/Dispute`, {
    method: "POST",
    body: payload,
  });
