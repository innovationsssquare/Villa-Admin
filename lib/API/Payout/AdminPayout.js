import { apiFetch } from "@/lib/API/apiClient";

const safePayoutFetch = (endpoint, options = {}) =>
  apiFetch(endpoint, {
    fallbackData: [],
    logTag: "Payout API",
    ...options,
  });

/**
 * Fetch all hosts with pending payout balance, verified bank accounts, and settlement state
 */
export const getAdminPendingHosts = async ({
  search = "",
  statusFilter = "all",
  page,
  limit,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (search) params.append("search", search);
  if (statusFilter) params.append("statusFilter", statusFilter);
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return safePayoutFetch(`/Payout/admin/pending-hosts?${params.toString()}`);
};

/**
 * Execute live RazorpayX payout transfer to host
 */
export const adminExecutePayout = async ({
  ownerId,
  payoutId,
  amount,
  mode = "IMPS",
  narration = "",
  adminNotes = "",
  allowEarlyPendingPayout = false,
}) => {
  return safePayoutFetch(`/Payout/admin/execute-payout`, {
    method: "POST",
    body: {
      ownerId,
      ...(payoutId ? { payoutId } : {}),
      amount,
      mode,
      narration,
      adminNotes,
      ...(allowEarlyPendingPayout ? { allowEarlyPendingPayout: true } : {}),
    },
  });
};

/**
 * Fetch unified transaction ledger of all payouts with UTR and status
 */
export const getAdminPayoutLedger = async ({
  page = 1,
  limit = 20,
  search = "",
  status = "all",
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (search) params.append("search", search);
  if (status) params.append("status", status);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return safePayoutFetch(`/Payout/admin/ledger?${params.toString()}`);
};

/**
 * Get total platform earnings (commissions, taxes, gateway fees)
 */
export const getAdminEarningsTotal = async () => {
  return safePayoutFetch("/Payout/total-earnings");
};

/**
 * Trigger automated checkout settlement job on demand
 */
export const triggerAutoSettlement = async () => {
  return safePayoutFetch("/Payout/admin/auto-settle", {
    method: "POST",
  });
};

/**
 * Fetch Live RazorpayX Account Balance
 */
export const getAdminRazorpayXBalance = async () => {
  return safePayoutFetch("/Payout/admin/razorpayx-balance");
};

/**
 * Create an Instant Payout Link for a Host
 */
export const adminCreatePayoutLink = async ({
  ownerId,
  amount,
  description = "",
  sendSms = true,
  sendEmail = true,
  allowEarlyPendingPayout = false,
}) => {
  return safePayoutFetch("/Payout/admin/payout-link", {
    method: "POST",
    body: {
      ownerId,
      amount,
      description,
      sendSms,
      sendEmail,
      ...(allowEarlyPendingPayout ? { allowEarlyPendingPayout: true } : {}),
    },
  });
};

/**
 * Safely reset a failed/reversed payout back to eligible (or on_hold if disputed) for retry
 */
export const adminResetFailedPayout = async (payoutId, reason = "") => {
  if (!payoutId) {
    return { success: false, message: "Payout ID is required." };
  }
  return safePayoutFetch(
    `/Payout/admin/reset-failed/${encodeURIComponent(String(payoutId))}`,
    {
      method: "POST",
      body: { reason },
    }
  );
};

/**
 * Fetch all Payout Links
 */
export const getAdminPayoutLinks = async ({ count = 20, skip = 0 } = {}) => {
  return safePayoutFetch(`/Payout/admin/payout-links?count=${count}&skip=${skip}`);
};

/**
 * Documented internal tax-policy & GST reconciliation approval for a payout
 * POST /api/v1/Payout/admin/:payoutId/reconcile-tax
 */
export const adminReconcilePayoutTax = async (payoutId, payload = {}) => {
  if (!payoutId) {
    return { success: false, message: "Payout ID is required." };
  }
  return safePayoutFetch(
    `/Payout/admin/${encodeURIComponent(String(payoutId))}/reconcile-tax`,
    {
      method: "POST",
      body: payload,
      fallbackData: null,
    }
  );
};

/**
 * Fetch monthly CA tax register rows (JSON) for secure authenticated CSV download
 */
export const getAdminTaxExport = async ({ month = "", type = "all" } = {}) => {
  const params = new URLSearchParams();
  if (month) params.append("month", month);
  if (type) params.append("type", type);
  params.append("format", "json");
  return safePayoutFetch(`/Payout/admin/tax-export?${params.toString()}`, {
    fallbackData: [],
  });
};
