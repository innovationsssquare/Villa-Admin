import { apiFetch } from "@/lib/API/apiClient";

const assertSuccess = (res, fallbackMessage) => {
  if (!res || res.success === false || res.status === false) {
    const err = new Error(res?.message || fallbackMessage);
    err.status = res?.httpStatus || null;
    err.code = res?.code || null;
    err.latest = res?.data || null;
    throw err;
  }
  return res;
};

/**
 * Fetch all host inquiries with optional filtering, assignment, follow-up, sorting, search & pagination
 */
export const getAllHostInquiries = async ({
  page = 1,
  limit = 20,
  status = "all",
  search = "",
  propertyType = "all",
  assignedTo = "all",
  followUp = "all",
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (status && status !== "all") params.append("status", status);
  if (search && search.trim()) params.append("search", search.trim());
  if (propertyType && propertyType !== "all") params.append("propertyType", propertyType);
  if (assignedTo && assignedTo !== "all") params.append("assignedTo", assignedTo);
  if (followUp && followUp !== "all") params.append("followUp", followUp);
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  const res = await apiFetch(`/HostInquiry/all?${params.toString()}`, {
    fallbackData: [],
    logTag: "HostInquiry API",
  });
  return assertSuccess(res, "Failed to fetch host inquiries");
};

/**
 * Update host inquiry status, assignment, follow-up date & admin notes.
 * Pass `expectedUpdatedAt` to detect concurrent edits by another admin (HTTP 409).
 */
export const updateHostInquiryStatus = async (
  id,
  { status, adminNotes, assignedTo, followUpDate, expectedUpdatedAt } = {}
) => {
  const body = {};
  if (status !== undefined) body.status = status;
  if (adminNotes !== undefined) body.adminNotes = adminNotes;
  if (assignedTo !== undefined) body.assignedTo = assignedTo;
  if (followUpDate !== undefined) body.followUpDate = followUpDate;
  if (expectedUpdatedAt) body.expectedUpdatedAt = expectedUpdatedAt;

  const res = await apiFetch(`/HostInquiry/update-status/${id}`, {
    method: "PATCH",
    body,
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

/**
 * Reuse existing Admin staff directory endpoint for assignment dropdowns
 */
export const getAdminStaffList = async () => {
  const res = await apiFetch("/Admin/get/admins", {
    fallbackData: [],
    logTag: "Admin Staff API",
  });
  return Array.isArray(res?.data) ? res.data : [];
};
