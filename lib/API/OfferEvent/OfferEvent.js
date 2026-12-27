import { apiFetch } from "@/lib/API/apiClient";

export async function fetchAllOfferEvents({
  page,
  limit,
  search,
  type,
  isActive,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) {
  const params = new URLSearchParams();
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (type && type !== "all") params.append("type", type);
  if (isActive !== undefined && isActive !== "all" && isActive !== "") params.append("isActive", String(isActive));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  const qs = params.toString();
  return apiFetch(`/OfferEvent/all${qs ? `?${qs}` : ""}`, {
    fallbackData: [],
    logTag: "OfferEvent API",
  });
}

export async function createOfferEventApi(data) {
  return apiFetch("/OfferEvent/create", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "OfferEvent API",
  });
}

export async function updateOfferEventApi(id, data) {
  return apiFetch(`/OfferEvent/update/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "OfferEvent API",
  });
}

export async function deleteOfferEventApi(id) {
  return apiFetch(`/OfferEvent/delete/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "OfferEvent API",
  });
}
