import { apiFetch } from "@/lib/API/apiClient";

export async function fetchAllHeroBanners({
  page,
  limit,
  search,
  isActive,
  sortBy = "createdAt",
  sortOrder = "desc",
} = {}) {
  const params = new URLSearchParams();
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (isActive !== undefined && isActive !== "all" && isActive !== "") params.append("isActive", String(isActive));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  const qs = params.toString();
  return apiFetch(`/HeroBanner/all${qs ? `?${qs}` : ""}`, {
    fallbackData: [],
    logTag: "HeroBanner API",
  });
}

export async function fetchActiveHeroBanners() {
  return apiFetch("/HeroBanner/active", {
    fallbackData: [],
    logTag: "HeroBanner API",
  });
}

export async function createHeroBannerApi(data) {
  return apiFetch("/HeroBanner/create", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "HeroBanner API",
  });
}

export async function updateHeroBannerApi(id, data) {
  return apiFetch(`/HeroBanner/update/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "HeroBanner API",
  });
}

export async function deleteHeroBannerApi(id) {
  return apiFetch(`/HeroBanner/delete/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "HeroBanner API",
  });
}

export async function toggleHeroBannerApi(id) {
  return apiFetch(`/HeroBanner/toggle/${id}`, {
    method: "PATCH",
    fallbackData: null,
    logTag: "HeroBanner API",
  });
}
