import { apiFetch, buildAdminAuthHeaders } from "@/lib/API/apiClient";
import { refreshAdminSession } from "@/lib/authClient";

const safeApiFetch = (endpoint, options = {}) =>
  apiFetch(endpoint, {
    fallbackData: null,
    logTag: "Analytics API",
    ...options,
  });

/**
 * Fetch executive metrics summary (Total bookings, revenue, paid, pending, cancellations)
 */
export const getAnalyticsSummary = async () => safeApiFetch("/Analytics/summary");

/**
 * Fetch booking status aggregation (confirmed, pending, cancelled, etc.)
 */
export const getBookingStatusAnalytics = async () =>
  safeApiFetch("/Analytics/booking-status");

/**
 * Fetch payment status aggregation (paid, pending, refunded)
 */
export const getPaymentStatusAnalytics = async () =>
  safeApiFetch("/Analytics/payment-status");

/**
 * Fetch payout status aggregation
 */
export const getPayoutStatusAnalytics = async () =>
  safeApiFetch("/Analytics/payout-status");

/**
 * Fetch revenue trend over time (monthly, weekly, daily)
 */
export const getRevenueTrends = async (period = "month") => {
  const groupBy = period === "daily" || period === "day" ? "day" : "month";
  return safeApiFetch(`/Analytics/revenue-trend?groupBy=${groupBy}`);
};

/**
 * Fetch property type distribution and revenue contribution
 */
export const getPropertyTypeAnalytics = async () =>
  safeApiFetch("/Analytics/property-type");

/**
 * Fetch coupon usage metrics
 */
export const getCouponsAnalytics = async () => safeApiFetch("/Analytics/coupons");

/**
 * Fetch cancellation statistics & root causes
 */
export const getCancellationAnalytics = async () =>
  safeApiFetch("/Analytics/cancellations");

/**
 * Fetch stay duration metrics (average nights per stay)
 */
export const getStayDurationAnalytics = async () =>
  safeApiFetch("/Analytics/stay-duration");

/**
 * Fetch executive business financial tally and actual revenue breakdown
 */
export const getBusinessFinancialTally = async ({
  timeframe = "all_time",
  startDate,
  endDate,
} = {}) => {
  const params = new URLSearchParams();
  if (timeframe) params.append("timeframe", timeframe);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);

  return safeApiFetch(`/Analytics/financial-tally?${params.toString()}`);
};

/**
 * Fetch live user & owner session counts, active numbers (web/app), and recent activity feed.
 * Falls back to same-origin MongoDB route /api/activity when remote Express endpoint returns 404.
 */
export const getOperationsOverview = async () =>
  safeApiFetch("/Analytics/operations-overview");

export const getUserOwnerActivity = async ({
  role = "all",
  status = "all",
  channel = "all",
  timeframe = "all",
  search = "",
  page = 1,
  limit = 20,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (role) params.append("role", role);
  if (status) params.append("status", status);
  if (channel) params.append("channel", channel);
  if (timeframe) params.append("timeframe", timeframe);
  if (search) params.append("search", search);
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  const query = params.toString();
  const remoteRes = await safeApiFetch(`/Analytics/user-owner-activity?${query}`);
  if (remoteRes?.success && remoteRes?.data) {
    return remoteRes;
  }

  if (remoteRes?.httpStatus === 404 && typeof window !== "undefined") {
    try {
      const fetchLocal = (tokenOverride = null) =>
        fetch(`/api/activity?${query}`, {
          cache: "no-store",
          credentials: "include",
          headers: buildAdminAuthHeaders({ tokenOverride }),
        });

      let localRes = await fetchLocal();
      if (localRes.status === 401) {
        const refreshed = await refreshAdminSession();
        if (refreshed) {
          localRes = await fetchLocal(refreshed);
        }
      }
      const parsed = await localRes.json().catch(() => null);
      if (localRes.ok && parsed?.success && parsed?.data) {
        return parsed;
      }
    } catch (err) {
      console.warn("[Analytics API] Same-origin /api/activity fallback failed:", err?.message || err);
    }
  }

  return remoteRes;
};
