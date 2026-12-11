import { apiFetch } from "@/lib/API/apiClient";

const safeBookingFetch = (endpoint, options = {}) =>
  apiFetch(endpoint, {
    fallbackData: [],
    logTag: "Booking API",
    ...options,
  });

export const GetAllbooking = async ({ page = 1, limit = 10 } = {}) => {
  const params = new URLSearchParams({ page, limit });
  return safeBookingFetch(`/Booking/admin?${params.toString()}`);
};

export const GetOfflineBookingsAdmin = async ({
  page = 1,
  limit = 50,
  search = "",
  propertyType,
  status,
  paymentStatus,
  startDate,
  endDate,
} = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (search && search.trim()) params.append("search", search.trim());
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);
  if (status && status !== "all") params.append("status", status);
  if (paymentStatus && paymentStatus !== "all") params.append("paymentStatus", paymentStatus);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);

  return safeBookingFetch(`/Booking/admin/offline?${params.toString()}`);
};

export const GetOfflinePromotionalUsers = async ({
  search = "",
  propertyType,
  page = 1,
  limit = 100,
} = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (search && search.trim()) params.append("search", search.trim());
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);

  return safeBookingFetch(`/Booking/offline/promotional-users?${params.toString()}`);
};

export const AdminApproveCancellation = async (
  bookingId,
  {
    refundAmount = 0,
    reason = "",
    adminNotes = "",
    processRazorpayRefund = false,
    transactionId = "",
  } = {}
) => {
  return safeBookingFetch(
    `/Booking/admin-approve-cancellation/${bookingId}`,
    {
      method: "PUT",
      fallbackData: null,
      body: {
        refundAmount,
        reason,
        adminNotes,
        processRazorpayRefund,
        transactionId,
      },
    }
  );
};

export const AdminRejectCancellation = async (
  bookingId,
  { rejectedReason = "", adminNotes = "" } = {}
) => {
  return safeBookingFetch(
    `/Booking/admin-reject-cancellation/${bookingId}`,
    {
      method: "PUT",
      fallbackData: null,
      body: {
        rejectedReason,
        adminNotes,
      },
    }
  );
};
