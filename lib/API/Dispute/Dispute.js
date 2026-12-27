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
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (status && status !== "ALL") params.append("status", status);
  if (priority && priority !== "ALL") params.append("priority", priority);
  if (search) params.append("search", search);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return safeDisputeFetch(`/Dispute?${params.toString()}`);
};

/**
 * Fetch a single dispute by ID
 */
export const getDisputeById = async (id) =>
  safeDisputeFetch(`/Dispute/${encodeURIComponent(String(id))}`);

/**
 * Update dispute status (e.g., UNDER_INVESTIGATION, AWAITING_EVIDENCE)
 */
export const updateDisputeStatus = async (id, { status, note }) =>
  safeDisputeFetch(`/Dispute/${encodeURIComponent(String(id))}/status`, {
    method: "PATCH",
    body: { status, note },
  });

/**
 * Add an internal admin note to a dispute
 */
export const addAdminNote = async (id, { note, isInternal = true }) =>
  safeDisputeFetch(`/Dispute/${encodeURIComponent(String(id))}/notes`, {
    method: "POST",
    body: { note, isInternal },
  });

/**
 * Execute resolution for a dispute (RESOLVED_REFUND_CUSTOMER, RESOLVED_PAYOUT_OWNER, RESOLVED_SPLIT, DISMISSED)
 */
export const resolveDispute = async (
  id,
  { action, amountRefunded = 0, amountPaidToOwner = 0, summary }
) =>
  safeDisputeFetch(`/Dispute/${encodeURIComponent(String(id))}/resolve`, {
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
