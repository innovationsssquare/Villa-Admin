import { apiFetch } from "@/lib/API/apiClient";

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
