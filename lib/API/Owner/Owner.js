import { apiFetch } from "@/lib/API/apiClient";

export const GetAllpropertiesowner = async ({ isVerified, page, limit } = {}) => {
  const params = new URLSearchParams();
  if (isVerified !== undefined && isVerified !== null && isVerified !== "") {
    params.append("isVerified", isVerified);
  }
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);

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
  apiFetch(`/Owner/get/owner/${id}`, {
    fallbackData: null,
    logTag: "Owner API",
  });

export const GetOwnerProperties = async (ownerId) =>
  apiFetch(`/Owner/owner/properties/${ownerId}`, {
    fallbackData: [],
    logTag: "Owner API",
  });

export const verifyowner = async (id, data) =>
  apiFetch(`/Owner/verify-owner/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "Owner API",
  });

export const updateDocumentStatus = async (ownerId, docId, data) =>
  apiFetch(`/Owner/update-document-status/${ownerId}/${docId}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "Owner API",
  });
