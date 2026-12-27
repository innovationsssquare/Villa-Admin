import { apiFetch } from "@/lib/API/apiClient";

export const GetAllpropertiesowner = async ({
  isVerified,
  page,
  limit,
  search = "",
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) => {
  const params = new URLSearchParams();
  if (isVerified !== undefined && isVerified !== null && isVerified !== "") {
    params.append("isVerified", isVerified);
  }
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);

  return apiFetch(`/Owner/get/owners?${params.toString()}`, {
    fallbackData: [],
    logTag: "Owner API",
  });
};

export const GetAllownerscount = async () =>
  apiFetch("/Owner/get-owner-counts", {
    fallbackData: null,
    logTag: "Owner API",
  });

export const Getownerbyid = async (id) =>
  apiFetch(`/Owner/get/owner/${encodeURIComponent(String(id))}`, {
    fallbackData: null,
    logTag: "Owner API",
  });

export const GetOwnerProperties = async (ownerId) =>
  apiFetch(`/Owner/owner/properties/${encodeURIComponent(String(ownerId))}`, {
    fallbackData: [],
    logTag: "Owner API",
  });

export const verifyowner = async (id, data) =>
  apiFetch(`/Owner/verify-owner/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "Owner API",
  });

export const updateDocumentStatus = async (ownerId, docId, data) =>
  apiFetch(
    `/Owner/update-document-status/${encodeURIComponent(String(ownerId))}/${encodeURIComponent(String(docId))}`,
    {
      method: "PUT",
      body: data,
      fallbackData: null,
      logTag: "Owner API",
    }
  );

export const getOwnerGstProfile = async (ownerId) =>
  apiFetch(`/owner-verification/admin/${encodeURIComponent(String(ownerId))}/gst`, {
    fallbackData: null,
    logTag: "Owner GST API",
  });

export const lookupOwnerGstin = async ({ ownerId, gstin }) =>
  apiFetch("/owner-verification/gst/lookup", {
    method: "POST",
    body: { ownerId, gstin },
    fallbackData: null,
    logTag: "Owner GST API",
  });

export const reviewOwnerGstProfile = async (ownerId, { action, reason = "" }) =>
  apiFetch(`/owner-verification/admin/${encodeURIComponent(String(ownerId))}/gst/verify`, {
    method: "POST",
    body: { action, reason },
    fallbackData: null,
    logTag: "Owner GST API",
  });

export const reviewOwnerIdentity = async (ownerId, { action, reason = "" }) =>
  apiFetch(`/owner-verification/admin/${encodeURIComponent(String(ownerId))}/identity/verify`, {
    method: "POST",
    body: { action, reason },
    fallbackData: null,
    logTag: "Owner Identity API",
  });

export const listOwnerVerifications = async ({ status, page = 1, limit = 10 } = {}) => {
  const params = new URLSearchParams({ page, limit });
  if (status) params.append("status", status);
  return apiFetch(`/owner-verification/admin/list?${params.toString()}`, {
    fallbackData: { list: [], total: 0, page: 1, pages: 1 },
    logTag: "Owner Verification API",
  });
};
