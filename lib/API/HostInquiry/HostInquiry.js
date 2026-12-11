import { apiFetch } from "@/lib/API/apiClient";

const assertSuccess = (res, fallbackMessage) => {
  if (!res || res.success === false || res.status === false) {
    throw new Error(res?.message || fallbackMessage);
  }
  return res;
};

/**
 * Fetch all host inquiries with optional filtering, search, and pagination
 */
export const getAllHostInquiries = async ({
  page = 1,
  limit = 20,
  status = "all",
  search = "",
  propertyType = "all",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (status && status !== "all") params.append("status", status);
  if (search && search.trim()) params.append("search", search.trim());
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);

  const res = await apiFetch(`/HostInquiry/all?${params.toString()}`, {
    fallbackData: [],
    logTag: "HostInquiry API",
  });
  return assertSuccess(res, "Failed to fetch host inquiries");
};

/**
 * Update host inquiry status and admin notes
 */
export const updateHostInquiryStatus = async (id, { status, adminNotes }) => {
  const res = await apiFetch(`/HostInquiry/update-status/${id}`, {
    method: "PATCH",
    body: { status, adminNotes },
    fallbackData: null,
    logTag: "HostInquiry API",
  });
  return assertSuccess(res, "Failed to update inquiry status");
};

/**
 * Delete host inquiry
 */
export const deleteHostInquiry = async (id) => {
  const res = await apiFetch(`/HostInquiry/delete/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "HostInquiry API",
  });
  return assertSuccess(res, "Failed to delete inquiry");
};
