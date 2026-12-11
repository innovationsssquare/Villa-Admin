import { apiFetch } from "@/lib/API/apiClient";

export async function fetchAllHeroBanners() {
  return apiFetch("/HeroBanner/all", {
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
