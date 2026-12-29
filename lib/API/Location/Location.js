import { apiFetch } from "@/lib/API/apiClient";

export const GetAlllocations = async ({ page, limit, search, type, isPopular, sortBy, sortOrder } = {}) => {
  const params = new URLSearchParams();
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));
  if (search && String(search).trim()) params.append("search", String(search).trim());
  if (type && type !== "all") params.append("type", type);
  if (isPopular !== undefined && isPopular !== "all") params.append("isPopular", String(isPopular));
  if (sortBy) params.append("sortBy", sortBy);
  if (sortOrder) params.append("sortOrder", sortOrder);
  const qs = params.toString();
  return apiFetch(`/Location/get/locations${qs ? `?${qs}` : ""}`, {
    fallbackData: [],
    logTag: "Location API",
  });
};

export const Createlocation = async (data) =>
  apiFetch("/Location/create/location", {
    method: "POST",
    body: data,
    fallbackData: null,
    logTag: "Location API",
  });

export const Deletelocation = async (id) =>
  apiFetch(`/Location/delete/location/${id}`, {
    method: "DELETE",
    fallbackData: null,
    logTag: "Location API",
  });

export const Getlocationbyid = async (id) =>
  apiFetch(`/Location/get/location/${id}`, {
    fallbackData: null,
    logTag: "Location API",
  });

export const UpdateLocation = async (id, data) =>
  apiFetch(`/Location/update/location/${id}`, {
    method: "PUT",
    body: data,
    fallbackData: null,
    logTag: "Location API",
  });

export const LookupLocationBoundary = async ({ name, coordinates, state } = {}) =>
  apiFetch("/Location/lookup-boundary", {
    method: "POST",
    body: { name, coordinates, state },
    fallbackData: null,
    logTag: "Location API",
  });

export const FetchAndSaveLocationBoundary = async (id) =>
  apiFetch(`/Location/${id}/fetch-boundary`, {
    method: "POST",
    fallbackData: null,
    logTag: "Location API",
  });

// Alias for backward compatibility
export const updateCategory = UpdateLocation;
export const updateLocation = UpdateLocation;
